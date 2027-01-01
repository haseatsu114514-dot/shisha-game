import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { suite, artifacts, storageSnapshot } from "./support.mjs";
import { savePortrait } from "./portrait.mjs";

const evidence = process.env.COMPARISON_DIR || path.join(artifacts, "ch2-main");
fs.mkdirSync(evidence, { recursive: true });
const test = name => `[data-test="ch2-main-${name}"]`;
const cityMap = '.vt-map[data-region="widehanga"]';
const pin = id => `${cityMap} .vt-pin[data-spot="${id}"]`;
const action = '[data-test="vt-a"]';
const home = '[data-test="vt-ch2-morning-home"]';
const spots = { ageha: 'ch2_ageha', kumicho: 'ch2_kumicho', kuraudo: 'ch2_rei', c_station: 'ch2_tournament_hall' };
const preservedKeys = ["money", "stamina", "stats", "statXp", "owned", "equip", "flavors", "flavorStock", "affinity", "affinityCarry", "story", "visits", "visitedDay", "lovers", "loveLevel", "lovePts", "loveCarry", "loverSince", "lastDate", "loverEventsSeen", "relationshipMemories", "romance", "romanceChoices", "finales", "friendHangouts", "contacts", "inbox", "pendingInvite", "recipes", "keepsakes", "best", "reel", "kuji", "goods", "trpg", "usedBaito", "baitoRecent"];

async function setup(page, { knownDoctor = true, knownRei = false, legacy = false, knownTrpg = true } = {}) {
  const before = await page.evaluate(async ({ knownDoctor, knownRei, legacy, knownTrpg }) => {
    const core = await import('./js/core/state.js');
    const value = core.newGame();
    Object.assign(value, { chapter: 1, phase: 'cleared', day: 14, slot: 2, money: 45678, stamina: 67 });
    value.stats = { technique: 36, sense: 27, guts: 25, charm: 28, insight: 32 };
    value.statXp = { sense: .6 };
    // 現行の第1章クリア済みfixtureはDAY7に受け取った台を持つ。
    // 旧セーブからの付与はlegacyケースとhome_shisha.mjsで別に検証する。
    value.owned.push('home_rig_set');
    value.flags._ev_midcheck = true;
    value.flags._ch1_preview_seen = true;
    value.flags._minto_name_known = true;
    value.flags._minto_identity_known = true;
    // 第1章クリア済み。LIME・地図・アワードの初回案内も終了している。
    value.flags._lime_tut = 1;
    value.flags._lime_opened = true;
    value.flags._vertical_map_tutorial_done = true;
    value.flags._award_tutorial = 4;
    value.met = { hajime: true, sumi: true, minto: true, tsumugi: true, dr_charcoal: knownDoctor, kuraudo: knownRei };
    value.flags._intro_dr_charcoal = knownDoctor;
    value.flags._intro_kuraudo = knownRei;
    // met is deliberately known without _met_*: name knowledge is not inferred from a spare flag.
    value.affinity = { tsumugi: 31, minto: 30 };
    value.affinityCarry = { tsumugi: .25 };
    value.flavors = ['double_apple', 'mint', 'blueberry'];
    value.flavorStock = { double_apple: 12.5, mint: 22, blueberry: 18 };
    // story.naru=3は2本目の交換シーンも読了済み。朝のhasContactによる旧保存補完前から整合させる。
    value.lovers = ['tsumugi', 'minto']; value.contacts.push('minto', 'naru');
    value.loverSince = { tsumugi: 11, minto: 13 }; value.lastDate = { tsumugi: 12 };
    value.loveLevel = { tsumugi: 2, minto: 1 }; value.lovePts = { tsumugi: 3, minto: 1 }; value.loveCarry = { tsumugi: .5 };
    value.relationshipMemories = ['tsumugi_creature'];
    value.story = { naru: 3 }; value.visits = { eden: 4 }; value.visitedDay = { eden: 13 };
    value.usedBaito = ['regular_old']; value.recipes = { past_recipe: true };
    value.keepsakes = ['qa_keepsake']; value.goods = [{ name: 'qa_good', sell: 500 }];
    value.best = { heat: 2 }; value.reel.count = 9; value.reel.lastChapter = 1;
    value.trpg.owned = knownTrpg ? ['qa_book'] : [];
    value.inbox = [{ id: 'qa_history', originId: 'qa_history', day: 13, read: true, done: true, replyState: 'none', log: [], msg: { sender: 'sumi', type: 'info', messages: ['previous chapter'] } }];
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0.1, seVolume: 0, voiceBlip: false }); core.saveConfig();
    core.save();
    if (legacy) {
      const old = JSON.parse(localStorage.getItem(core.SAVE_KEY));
      old.schema = 13; delete old.trpg;
      old.owned = old.owned.filter(id => id !== 'home_rig_set');
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
    }
    for (let i = 1; i <= 3; i++) localStorage.setItem(`suien_remake_slot${i}`, JSON.stringify({ ...value, savedAt: 1000 + i, money: 40000 + i }));
    window.__remake.vnTest.turbo = true;
    (await import('./js/chapters/ch1.js')).setupHooks();
    if (!legacy) await (await import('./js/chapters/ch1.js')).showClear();
    return structuredClone(value);
  }, { knownDoctor, knownRei, legacy, knownTrpg });
  return { value: before, storage: await storageSnapshot(page) };
}

async function preserved(page, before, { loaded = false, firstMeetings = [] } = {}) {
  const value = await page.evaluate(() => structuredClone(window.__remake.state));
  for (const key of preservedKeys) {
    if (value.day > 15 && key === 'stamina') {
      assert.equal(value.stamina, Math.min(await page.evaluate(async () => (await import('./js/core/stats.js')).maxStamina()), before.value.stamina + 14));
      continue;
    }
    if (value.day > 15 && key === 'inbox') {
      for (const item of before.value.inbox) assert.deepEqual(value.inbox.find(row => row.id === item.id), item);
      assert.equal(new Set(value.inbox.map(item => item.id)).size, value.inbox.length);
      continue;
    }
    if (!loaded) {
      let expected = key === 'keepsakes' && value.flags._ageha_first_purikura
        ? [...new Set([...before.value[key], 'ageha_first_purikura'])] : before.value[key];
      if (key === 'affinity' || key === 'affinityCarry') {
        expected = { ...expected };
        for (const id of firstMeetings) {
          assert.equal(before.value.met[id] || false, false, `${id}: the fixture really starts before the first meeting`);
          assert.equal(value.met[id], true, `${id}: only completed introductions earn the initial heart`);
          expected[id] = key === 'affinity' ? 9 : 0;
          assert.equal(value.flags[`_affinity_first_meeting_pending_${id}`], undefined, `${id}: initial heart is settled exactly once`);
        }
      }
      assert.deepEqual(value[key], expected, `Initial city story changed ${key}`);
    }
  }
  const storage = await storageSnapshot(page);
  for (const key of ['suien_remake_slot1', 'suien_remake_slot2', 'suien_remake_slot3', 'suien_remake_config']) assert.equal(storage.local[key], before.storage.local[key], `Automatic progress overwrote ${key}`);
}

async function begin(page) {
  await page.locator('[data-test="end-chapter2"]').tap();
  await page.locator(cityMap).waitFor({ timeout: 20000 });
}
async function watchMusic(page) {
  await page.evaluate(async () => {
    const audio = await import('./js/core/audio.js');
    const vn = await import('./js/vn/engine.js');
    const previous = vn.hooks.onLine;
    window.__ch2SceneMusic = [];
    window.__ch2SceneMusicLast = {};
    vn.hooks.onLine = (id, line) => {
      previous?.(id, line);
      window.__ch2SceneMusicLast[id] = audio.currentBgm();
      if (window.__ch2SceneMusic.at(-1)?.id !== id) {
        const bg = document.querySelector('#bg .bg-img:last-child')?.dataset.sceneBg;
        window.__ch2SceneMusic.push({ id, key: audio.currentBgm(), bg });
      }
    };
  });
}
const musicOf = page => page.evaluate(async () => (await import('./js/core/audio.js')).currentBgm());
// 全体表示の看板をタップしてから決定。選択中の看板は押し直すとそのまま入店する。
async function selectSpot(page, id) {
  const target = page.locator(pin(id));
  await target.locator('.vt-pin-hit').waitFor();
  if (await target.getAttribute('aria-current') !== 'true') {
    await page.locator('[data-test="vt-chip-wide"]').tap();
    await page.locator(`${cityMap}.overview`).waitFor();
    await target.locator('.vt-pin-hit').tap();
    await page.locator(`${pin(id)}[aria-current="true"] .vt-pin-hit`).waitFor();
  }
}

async function go(page, id) {
  await selectSpot(page, id);
  await page.locator(action).tap();
}

const visitsOf = page => page.evaluate(async () => {
  const { cityVisits } = await import('./js/chapters/ch2-progress.js');
  return [...cityVisits(__remake.state)];
});

async function statusOf(page, id) {
  return page.evaluate(async spot => {
    const { mapDestinations } = await import('./js/core/portrait-mode.js');
    return mapDestinations(document.querySelector('#screen > .map:not(.done)')).get(spot).status;
  }, spots[id]);
}

async function visit(page, id) {
  await go(page, spots[id]);
  if (id === 'c_station') {
    const close = page.locator('[data-test="sheet-rule-sheet-close"]');
    await close.waitFor();
    assert.match(await page.locator('[data-test="vt-sheet-pane"]').innerText(), /ストロベリー/);
    await close.tap();
  } else {
    // 挨拶、受け渡し、店内の会話が順に確定する。あげはの記念撮影の後で地図へ戻る。
    await page.waitForFunction(id => __remake.state.flags._ch2_deliveries.done[id], id);
    await page.waitForFunction(id => __remake.state.flags[`_ch2_city_inside_${id}`], id);
  }
  await page.locator(cityMap).waitFor();
  assert.equal(await statusOf(page, id), id === 'c_station' ? '今は用がない' : 'お届け済み');
}

// 駅からの帰路、tonariでの配達報告、帰宅・就寝を経て翌朝の行き先が出る。
// 途中のオートセーブと翌朝の操作を個別に確認し、どこで止まったかを区別する。
async function returnAfterDeliveries(page) {
  await go(page, 'station');
  await page.waitForFunction(() => {
    const saved = JSON.parse(localStorage.getItem('suien_remake_save'));
    return saved?.flags._ch2_deliveries?.reported && saved.flags._ch2_day1.stage === 'complete';
  });
  await page.locator(home).waitFor();
}

async function checkStation(page, guidance) {
  await selectSpot(page, 'station');
  const button = page.locator(action);
  assert.equal(await button.isDisabled(), !!guidance);
  assert.equal(await button.getAttribute('aria-label'), guidance || '駅へ戻る');
  assert.doesNotMatch(await page.locator('.vt-dest').innerText(), /null|undefined/);
  if (guidance) assert.equal(await page.locator('.vt-guide').filter({ hasText: guidance }).count(), 0, 'Station guidance appears once');
}

async function reloadSaved(page) {
  await page.reload();
  await page.locator('.vt-tt-ready [data-test="vt-title-continue"]:enabled').tap({ timeout: 30000 });
}
async function screenshot(page, name) {
  await page.waitForFunction(() => !document.querySelector('#vn.active') && Number(getComputedStyle(document.getElementById('vn')).opacity) < .02);
  if (name === 'chapter1-clear.png') await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.end-title')).opacity) > .99);
  await savePortrait(page, { path: path.join(evidence, name) });
}

await suite('ch2-main', async check => {
  await check('first-day-portrait-map-uses-shared-store-signs', async page => {
    await page.evaluate(async () => {
      const { newGame } = await import('./js/core/state.js');
      const { advanceToChapterTwo, dayOneProgress } = await import('./js/chapters/ch2-progress.js');
      const { acceptChapterTwoDeliveries } = await import('./js/chapters/ch2-deliveries.js');
      const { resumeChapterTwo } = await import('./js/chapters/ch2.js');
      const value = newGame();
      Object.assign(value, { phase: 'cleared', day: 14 });
      advanceToChapterTwo(value);
      value.flags._vertical_map_tutorial_done = true;
      dayOneProgress(value).stage = 'map';
      acceptChapterTwoDeliveries(value);
      await resumeChapterTwo();
    });
    const map = page.locator(cityMap);
    await map.waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector('.vt-map[data-region="widehanga"] .vt-map-img');
      return image?.src.endsWith('bg_widehanga_map_tall_day.webp') && image.naturalWidth > 0 && image.naturalWidth === image.naturalHeight;
    });
    for (const id of ['ch2_shop', 'ch2_ageha', 'ch2_kumicho', 'ch2_rei', 'ch2_c_station']) {
      const sign = map.locator(`.vt-pin[data-spot="${id}"] .vt-pin-sign.logo`);
      assert.equal(await sign.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(255, 250, 240)', id);
    }
    const hallPin = map.locator('.vt-pin[data-spot="ch2_tournament_hall"]');
    await hallPin.locator('.vt-pin-sign.facility [data-facility="tournament_hall"]').waitFor();
    assert.equal(await hallPin.locator('.store-logo').count(), 0);
    assert.equal(await page.locator('.vt-dest-type').textContent(), 'シーシャ屋');
    assert.equal(await page.locator('.vt-map-objective').textContent(), '配達先');
    await page.waitForFunction(() => {
      const preview = document.querySelector('.vt-dest-photo');
      return preview?.src.endsWith('bg_ch2_ageha_entry.webp') && preview.naturalWidth > 0;
    });
  });
  await check('specified-dialogue-music-restores-the-scene-track', async page => {
    await page.mouse.click(1, 1); // 実操作で既存AudioContextを解放する。
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js'); core.newGame();
      const audio = await import('./js/core/audio.js');
      const vn = await import('./js/vn/engine.js');
      await (await import('./js/chapters/ch2-city-data.js')).loadPreparationDialogues();
      audio.playBgm('tonari'); vn.vnTest.turbo = true;
      window.__specifiedMusic = [];
      vn.hooks.onLine = id => { if (id === 'ch2_slump_taste') window.__specifiedMusic.push(audio.currentBgm()); };
      await vn.play('ch2_slump_taste');
    });
    const music = await page.evaluate(() => window.__specifiedMusic);
    assert(music.length > 0);
    assert(music.every(key => key === 'bgm_taste_distant'), 'Existing dialogue-specific music must remain in effect');
    assert.equal(await musicOf(page), 'tonari', 'Dialogue completion returns to its existing scene track');
  });
  await check('chapter-clear-to-city-preserves-progress', async page => {
    const before = await setup(page);
    await watchMusic(page);
    for (const testId of ['end-chapter2', 'end-title']) await page.locator(`[data-test="${testId}"]`).tap({ trial: true });
    await screenshot(page, 'chapter1-clear.png');
    await begin(page);
    assert.equal(await musicOf(page), 'bgm_yuzugaya', 'Chapter 2 city must replace tournament aftermath music');
    const music = await page.evaluate(() => window.__ch2SceneMusic);
    assert.equal(music.find(row => row.id === 'remake_ch2_departure')?.key, 'tonari');
    // 到着の1行目は、街の曲の読み込みが間に合わなければ前の曲のまま始まる（ch2.js の prepareSceneBgm は曲を待たずに会話を出す）。
    // 電車の演出が軽くなり（#5150）、早送りでは電車の間に読み込む時間が無い。到着の場面の中で街の曲へ替わることを確かめる。
    assert(['tonari', 'bgm_yuzugaya'].includes(music.find(row => row.id === 'ch2_city_arrival')?.key), 'Arrival starts on the departure track or the city track');
    assert.equal(await page.evaluate(() => window.__ch2SceneMusicLast.ch2_city_arrival), 'bgm_yuzugaya', 'The arrival scene itself switches to the city track');
    const value = await page.evaluate(() => window.__remake.state);
    assert.equal(value.chapter, 2); assert.equal(value.day, 15); assert.equal(value.phase, 'daily');
    assert.equal(value.flags._ch1_cleared, true);
    assert.equal(await page.locator('.vt-where small').textContent(), 'DAY 1');
    assert.doesNotMatch(await page.locator('.vt-hud').textContent(), /あと\d+日/, '大会までの残り日数は左上カードに出さない（#3033）');
    await checkStation(page, '配達あと3件・会場未確認');
    await page.locator('[data-test="vt-chip-menu"]').tap({ trial: true });
    await screenshot(page, 'city-day1.png');
    // 第1章以降と同じLIMEボタン。初日の地図で開いて閉じても、地図と進行はそのまま。
    await page.locator('[data-test="vt-chip-lime"]').tap();
    await page.locator('.vt-sheet-host .s-lime-reply.s-ghost').tap();
    await page.locator(cityMap).waitFor();
    assert.equal(await page.evaluate(() => window.__remake.state.flags._lime_opened), true);
    await preserved(page, before);
  });

  await check('touch-visits-rooms-and-first-day-ending', async page => {
    const before = await setup(page, { knownTrpg: false });
    await watchMusic(page);
    await begin(page);
    assert.equal(await musicOf(page), 'bgm_yuzugaya');
    for (const id of ['ch2_aquarium', 'ch2_sento', 'trpg_bar']) assert.equal(await page.locator(pin(id)).count(), 0, 'A meeting is not a spot introduction');
    for (const id of ['ageha', 'kuraudo', 'c_station', 'kumicho']) await visit(page, id);
    const scenes = await page.evaluate(() => window.__ch2SceneMusic);
    for (const [id, asset] of Object.entries({ ageha: 'ageha', kuraudo: 'rei', kumicho: 'kumicho' })) {
      const bg = `bg_ch2_${asset}_entry.png`;
      const entrance = id === 'kumicho' ? 'bg_ch2_kumicho_landing.png' : bg;
      assert.equal(scenes.find(row => row.id === `ch2_city_${id}`)?.bg, entrance, 'The first greeting line starts at the store entrance');
      assert.equal(scenes.find(row => row.id === `remake_ch2_delivery_${id}`)?.bg, bg, 'The handoff continues at the same store');
      assert.equal(scenes.find(row => row.id === `ch2_city_${id}_inside`)?.bg, bg, 'The talk after delivery stays inside');
      assert.equal(scenes.find(row => row.id === `ch2_city_${id}_inside`)?.key, 'bgm_yuzugaya');
    }
    // VOL13: 街の遊び場の紹介は初日に続けて読まず、DAY2以降にその店へ初めて通った時に読む（ch2_daily で確認）
    for (const id of ['ch2_aquarium', 'ch2_sento', 'trpg_bar']) assert.equal(await page.locator(pin(id)).count(), 0, 'Deliveries do not read the city introductions');
    const intros = await page.evaluate(() => window.__ch2SceneMusic.map(row => row.id));
    for (const id of ['remake_ch2_kuraudo_trpg', 'remake_ch2_ageha_aquarium', 'remake_ch2_kumicho_sento']) assert(!intros.includes(id), `${id} waits for the first own visit`);
    await screenshot(page, 'city-after-deliveries.png');
    await checkStation(page);
    await returnAfterDeliveries(page);
    assert.equal(await musicOf(page), 'bgm_yuzugaya');
    const value = await page.evaluate(() => window.__remake.state);
    assert.equal(value.chapter, 2); assert.equal(value.day, 16); assert.equal(value.slot, 0);
    assert.equal(value.flags._ch2_day1.stage, 'complete');
    assert.deepEqual(value.flags._ch2_deliveries.done, { ageha: true, kuraudo: true, kumicho: true });
    assert.equal(value.flags._ch2_deliveries.reported, true);
    assert.equal(value.keepsakes.filter(id => id === 'ageha_first_purikura').length, 1);
    for (const id of ['ageha', 'kuraudo', 'kumicho']) assert.equal(value.flags[`_ch2_city_inside_${id}`], true);
    assert.equal(await page.locator(test('next-day')).count(), 0);
    await screenshot(page, 'touch-first-day-complete.png');
    await preserved(page, before, { firstMeetings: ['ageha', 'kuraudo', 'kumicho'] });
    await reloadSaved(page);
    await page.locator(home).waitFor();
    assert.equal(await musicOf(page), 'bgm_yuzugaya', 'LOAD after sleep restores morning music');
    assert.equal(await page.evaluate(() => window.__remake.state.day), 16, 'Loading completion advanced the date again');
    await preserved(page, before, { firstMeetings: ['ageha', 'kuraudo', 'kumicho'] });
  });

  await check('autosave-resumes-partial-city-without-replaying-opening', async page => {
    const before = await setup(page); await begin(page); await visit(page, 'kuraudo');
    await reloadSaved(page); await page.locator(cityMap).waitFor();
    assert.equal(await musicOf(page), 'bgm_yuzugaya', 'LOAD in the city must replace title music');
    assert.equal(await statusOf(page, 'kuraudo'), 'お届け済み');
    assert.equal(await statusOf(page, 'ageha'), '配達先');
    assert.deepEqual(await visitsOf(page), ['kuraudo']);
    assert.equal(await page.locator('#vn.active').count(), 0);
    assert.equal(await page.evaluate(() => window.__remake.state.day), 15);
    assert.equal(await page.evaluate(() => window.__remake.state.flags._ch2_city_inside_kuraudo), true);
    await preserved(page, before, { firstMeetings: ['kuraudo'] });
  });

  await check('restored-city-snapshot-resumes-earlier-city-point', async page => {
    const before = await setup(page); await begin(page); await visit(page, 'kumicho');
    const citySave = await page.evaluate(() => localStorage.getItem("suien_remake_save"));
    await visit(page, 'c_station');
    await checkStation(page, '配達あと2件');
    await visit(page, 'ageha');
    await visit(page, 'kuraudo');
    await returnAfterDeliveries(page);
    await page.locator(home).tap();
    await page.locator('.vt-map[data-region="home"]').waitFor();
    // Restore the isolated snapshot to check that the city route still resumes.
    await page.evaluate(raw => localStorage.setItem("suien_remake_save", raw), citySave);
    await reloadSaved(page);
    await page.locator(cityMap).waitFor();
    assert.equal(await musicOf(page), 'bgm_yuzugaya', 'CONTINUE restores the city track');
    assert.equal(await statusOf(page, 'kumicho'), 'お届け済み');
    assert.equal(await page.locator(pin(spots.c_station)).locator('.vt-pin-hit').getAttribute('aria-label'), '県大会ホール・会場未確認');
    assert.deepEqual(await visitsOf(page), ['kumicho']);
    assert.equal(await page.evaluate(() => window.__remake.state.flags._ch2_day1.stage), 'map');
    const storage = await storageSnapshot(page);
    for (const key of ['suien_remake_slot2','suien_remake_slot3','suien_remake_config']) assert.equal(storage.local[key], before.storage.local[key]);
  });

  await check('failed-data-load-keeps-chapter-one-clear-and-retries', async page => {
    const before = await setup(page);
    await page.route('**/data/dialogue/ch2_city.json', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{ invalid' }));
    await page.locator('[data-test="end-chapter2"]').tap();
    await page.locator(test('error')).waitFor();
    assert.equal(await page.evaluate(() => window.__remake.state.chapter), 1);
    assert.equal(await page.evaluate(() => window.__remake.state.phase), 'cleared');
    assert.equal((await storageSnapshot(page)).local.suien_remake_save, before.storage.local.suien_remake_save);
    await page.unroute('**/data/dialogue/ch2_city.json');
    await page.locator(test('retry')).tap();
    await page.locator(cityMap).waitFor({ timeout: 20000 });
    assert.equal(await page.evaluate(() => window.__remake.state.day), 15);
    await preserved(page, before);
  });

  await check('actual-name-knowledge-prevents-duplicate-meetings', async page => {
    await setup(page, { knownDoctor: true, knownRei: true }); await begin(page); await visit(page, 'kuraudo');
    const text = await page.evaluate(async () => (await import('./js/vn/engine.js')).backlog().map(line => line.text).join('\n'));
    assert(!text.includes('私はチャコール博士'));
    assert(text.includes('案内板とにらめっこですか'));
    assert(!text.includes('クラウドでいい'));
    assert(text.includes('街を見てるのか'));
  });

  await check('missing-doctor-met-flag-still-remembers-chapter-one-judge', async page => {
    const before = await setup(page, { knownDoctor: false }); await begin(page);
    const text = await page.evaluate(async () => (await import('./js/vn/engine.js')).backlog().map(line => line.text).join('\n'));
    assert(text.includes('地元大会以来ですね'));
    assert(text.includes('審査のあとも'));
    assert(!text.includes('私はチャコール博士'));
    assert(!text.includes('どうして俺の名前を'));
    assert.equal(await page.evaluate(() => window.__remake.state.met.dr_charcoal), true);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('suien_remake_save')).met.dr_charcoal), true);
    assert.equal(await page.evaluate(() => window.__remake.state.flags._affinity_first_meeting_pending_dr_charcoal), undefined);
    await preserved(page, before);
  });

  await check('reload-during-delivery-room-does-not-complete-unread-room', async page => {
    const before = await setup(page); await begin(page);
    // J05の配達導線はそのまま店内へ入る。店内に入った瞬間に送りを止め、未読のままリロードする。
    await page.evaluate(async () => {
      const vn = await import('./js/vn/engine.js');
      const prev = vn.hooks.onEnter;
      vn.hooks.onEnter = (id, target) => { prev?.(id, target); if (id === 'ch2_city_kuraudo_inside') window.__remake.vnTest.turbo = false; };
    });
    await go(page, spots.kuraudo);
    // 挨拶→配達の受け渡しを turbo で抜け、店内会話に入って止まるのを待つ（店頭カードは挟まない）。
    await page.waitForFunction(() => window.__ch2Main?.scene === 'ch2_city_kuraudo_inside');
    await page.locator('.vt-shell[data-scene="vn"] [data-test="vt-text"]').waitFor();
    assert.equal(await page.locator(test('stop')).count(), 0, '配達は店頭カードを挟まず店内へ入る');
    // 店内に入る前に配達の受け渡しは確定済み。中断で面識・配達完了は巻き戻らない。
    assert.equal(await page.evaluate(() => window.__remake.state.flags._ch2_deliveries.done.kuraudo), true);
    assert.equal(await page.evaluate(() => window.__remake.state.met.kuraudo), true);
    await reloadSaved(page); await page.locator(cityMap).waitFor();
    assert.equal(await page.evaluate(() => !!window.__remake.state.flags._ch2_city_inside_kuraudo), false, '未読の店内は完了扱いにしない');
    assert.equal(await page.evaluate(() => window.__remake.state.flags._ch2_deliveries.done.kuraudo), true);
    assert.equal(await page.evaluate(() => window.__remake.state.met.kuraudo), true, '完読した顔合わせの面識は残る');
    assert.equal(await statusOf(page, 'kuraudo'), 'お届け済み');
    assert.deepEqual(await visitsOf(page), ['kuraudo']);
    await preserved(page, before, { firstMeetings: ['kuraudo'] });
  });

  await check('legacy-cleared-save-can-enter-day-one', async page => {
    const before = await setup(page, { legacy: true });
    await reloadSaved(page); await page.locator('[data-test="end-chapter2"]').waitFor();
    await page.evaluate(() => { window.__remake.vnTest.turbo = true; });
    await begin(page);
    assert.equal(await page.evaluate(() => window.__remake.state.day), 15);
    await preserved(page, before, { loaded: true });
    const value = await page.evaluate(() => window.__remake.state);
    for (const key of ['money','stamina','stats','statXp','owned','equip','flavors','flavorStock','lovers','loverSince','relationshipMemories']) assert.deepEqual(value[key], before.value[key]);
    assert.equal(value.owned.filter(id => id === 'home_rig_set').length, 1, 'Legacy migration grants exactly one tabletop rig');
    assert.deepEqual(value.trpg, { ...before.value.trpg, owned: [] }, 'Old saves acquired unread TRPG records');
  });
  await check('city-shop-purchases-and-discovery-boundary', async page => {
    await setup(page, { knownTrpg: false }); await begin(page);
    const initial = await page.evaluate(() => structuredClone(__remake.state));
    assert.equal(await page.evaluate(async () => (await import('./js/daily/trpg.js')).trpgSpot()), null);
    assert.equal(await page.evaluate(async () => (await (await import('./js/daily/trpg.js')).openTrpgBar()).completed), false);
    await go(page, 'ch2_shop');
    const sheet = id => page.locator(`[data-test="sheet-${id}"]`);
    await sheet('buy-strawberry').waitFor();
    assert.equal(await sheet('buy-afsahr_strawberry').count(), 0);
    assert.match(await page.locator('.s-shop-head').textContent(), /Dr\.fookah 柚ヶ谷店/);
    assert.equal(await sheet('shop-upstairs').count(), 0, 'Rio is not teleported to the branch');
    await sheet('buy-strawberry').tap();
    await sheet('quantity-strawberry').filter({ hasText: /^1$/ }).waitFor();
    assert.equal(await page.evaluate(() => __remake.state.money), initial.money, 'Selecting is not purchasing');
    await sheet('shop-checkout').tap();
    const after = await page.evaluate(() => structuredClone(__remake.state));
    assert.equal(after.money, initial.money - 1700); assert.equal(after.flavorStock.strawberry, 50);
    assert.equal(after.day, initial.day); assert.equal(after.slot, initial.slot);
    await sheet('shop-leave').tap();
    await page.locator(cityMap).waitFor();
    await go(page, 'ch2_c_station');
    await page.waitForFunction(() => __remake.state.flags._ch2_looked_ch2_c_station);
    await page.locator(cityMap).waitFor();
    const branch = await page.evaluate(() => structuredClone(__remake.state));
    assert(branch.flags._ch2_looked_ch2_c_station);
    assert.equal(branch.flags._ch2_city_visit_c_station, undefined, 'The branch is distinct from checking the tournament hall');
    assert.equal(branch.money, after.money); assert.equal(branch.slot, after.slot);
    await visit(page, 'kuraudo');
    assert.equal(await page.locator(pin('trpg_bar')).count(), 0, 'A delivery greeting is not the TRPG introduction (VOL13)');
    await reloadSaved(page);
    await page.locator(cityMap).waitFor();
    assert.equal(await page.locator(pin('trpg_bar')).count(), 0, 'Reload does not invent the discovery');
    assert.equal(await page.evaluate(() => __remake.state.flavorStock.strawberry), 50);
  });

  await check('purikura-actual-known-guest-solo-and-skip', async page => {
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js'); const v = core.newGame();
      Object.assign(v, { chapter: 2, phase: 'daily', day: 16, slot: 0, money: 12345, stamina: 80 });
      v.met = { hajime: true, ageha: true, kumicho: true };
      Object.assign(v.flags, { _ch2_day1: { startDay: 15 }, _ageha_first_purikura: true });
      __remake.vnTest.turbo = true;
      await (await import('./js/chapters/ch2-city-data.js')).loadChapterTwoDialogues();
      const { PREPARATION_SPOTS } = await import('./js/chapters/ch2-preparation.js');
      const { spotAvailability } = await import('./js/daily/spot-access.js');
      const ryujiShop = PREPARATION_SPOTS.find(s => s.id === 'ch2_kumicho');
      window.__ryujiShopStatus = () => spotAvailability(ryujiShop);
      const vn = await import('./js/vn/engine.js'); window.__photoTrace = [];
      vn.hooks.onLine = (id, line) => window.__photoTrace.push({ id, text: line.text });
      window.__offerPhoto = async () => {
        const { offerAgehaPurikura } = await import('./js/chapters/ch2-purikura.js');
        const { ROOMS } = await import('./js/chapters/ch2-city-data.js');
        window.__photoDone = false;
        await offerAgehaPurikura(ROOMS.ageha); window.__photoDone = true;
      };
      void window.__offerPhoto();
    });
    assert.equal(await page.evaluate(() => window.__ryujiShopStatus().tag), '本日定休日');
    // PFC19: まず「撮る（400円）」→ あげはが居合わせた知り合いとの2ショットを勧める → 相手を選ぶ
    await page.locator('[data-test="vt-purikura-shoot"]').click();
    await page.locator('[data-test="vt-purikura-with-kumicho"]').waitFor();
    assert.equal(await page.locator('[data-test^="vt-purikura-with-"]').count(), 1);
    await page.locator('[data-test="vt-purikura-with-kumicho"]').click();
    await page.locator('[data-test="pks-start"]').tap();
    await page.locator('[data-test="pks-shoot"]').tap();
    const layer = page.locator('[data-test="pks-layer"]');
    const craftsman = 'img[src="img/cgs/purikura-key/cg_ryuji_purikura.webp"]';
    await layer.locator('xpath=..').locator(craftsman).waitFor();
    await page.locator('[data-test="pks-tab-stamp"]').click();
    await page.locator('[data-test="pks-stamp-coal"]').click();
    await page.locator('[data-test="pks-tab-pen"]').click();
    const box = await page.locator('[data-test="pks-photo"]').boundingBox();
    await page.mouse.move(box.x + box.width * .25, box.y + box.height * .4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .7, box.y + box.height * .55, { steps: 5 });
    await page.mouse.up();
    await page.locator('[data-test="pks-done"]').click();
    await page.locator('[data-test="purikura-photo"][data-doodle="own"]').locator(craftsman).waitFor();
    await page.locator('[data-test="purikura-receive"]').click();
    await page.waitForFunction(() => window.__photoDone);
    let v = await page.evaluate(() => structuredClone(__remake.state));
    assert(v.flags._ryuji_melty_greeting); assert(v.keepsakes.includes('ryuji_purikura'));
    const guestPhoto = v.flags._ageha_purikura_history[0];
    assert.deepEqual(guestPhoto.people, ['hajime', 'kumicho']);
    assert.deepEqual(guestPhoto.doodle.items.map(item => item.id), ['star', 'coal'], '相手が貼った星とプレイヤーのスタンプを一緒に持ち帰る');
    assert.equal(guestPhoto.doodle.strokes.length, 1);
    assert.equal(guestPhoto.doodle.fourPanel, true);
    assert(await page.evaluate(async () => {
      const { readGalleryProgress } = await import('./js/core/gallery-progress.js');
      const { galleryEntries } = await import('./js/core/gallery-catalog.js');
      const entries = galleryEntries({ cgs: ['cg_ryuji_purikura.png'] }, readGalleryProgress(), []);
      const saved = entries.find(e => e.photo?.cg === 'cg_ryuji_purikura')?.photo;
      if (saved?.doodle?.strokes.length !== 1) return false;
      const { printedPurikura } = await import('./js/core/purikura-photo.js');
      const print = photo => printedPurikura(photo, id => id);
      const legacy = structuredClone(saved);
      delete legacy.doodle.fourPanel;
      return !!print(saved).querySelector('img[src="img/cgs/purikura-key/cg_ryuji_purikura.webp"]')
        && !!print(legacy).querySelector('.pkd-portraits');
    }));
    assert.equal(v.money, 12345 - 400); assert.equal(v.stamina, 80); assert.equal(v.slot, 0);
    const trace = await page.evaluate(() => window.__photoTrace);
    assert(trace.some(row => row.id === 'remake_ch2_ryuji_melty_greeting'));
    assert(trace.some(row => row.text?.includes('左右の高さ')));
    await page.evaluate(() => { __remake.state.slot = 1; void window.__offerPhoto(); });
    assert.equal(await page.evaluate(() => window.__ryujiShopStatus().tag), '本日定休日');
    await page.locator('[data-test="vt-purikura-shoot"]').click();
    await page.locator('[data-test="vt-purikura-solo"]').waitFor();
    assert.equal(await page.locator('[data-test^="vt-purikura-with-"]').count(), 0, 'A past visitor is not a current guest');
    await page.locator('[data-test="vt-purikura-solo"]').click();
    // 撮影前に背景を選び、撮影後に持ち込みの台と機材のスタンプを置く。
    await page.locator('[data-test="pks-start"]').tap();
    await page.locator('[data-test="pks-bg-leopard"]').tap();
    await page.locator('[data-test="pks-shoot"]').tap();
    await page.locator('[data-test="pks-tab-rig"]').click();
    await page.locator('[data-test="pks-rig"]').selectOption("home_rig_set");
    await page.locator('[data-test="pks-tab-stamp"]').click();
    await page.locator('[data-test="pks-stamp-coal"]').click();
    await page.locator('[data-test="pks-done"]').click();
    await page.locator('[data-test="purikura-receive"]').click();
    await page.waitForFunction(() => window.__photoDone);
    assert(await page.evaluate(() => __photoTrace.some(row => row.text?.includes('うちですらやったことないのに'))));
    assert.equal(await page.evaluate(() => __remake.state.money), 12345 - 800, 'Each completed repeat photo costs 400 yen');
    await page.evaluate(() => { __remake.state.slot = 2; void window.__offerPhoto(); });
    await page.locator('[data-test="vt-purikura-skip"]').click();
    await page.waitForFunction(() => window.__photoDone);
    v = await page.evaluate(() => structuredClone(__remake.state));
    assert.equal(v.money, 12345 - 800, 'Declining does not charge for a photo');
    const doodle = v.flags._ageha_purikura_history[1].doodle;
    assert.deepEqual(doodle.bg, ["leopard", "leopard"]);
    assert.equal(doodle.rig, "home_rig_set");
    assert.equal(doodle.items[0].id, "coal");
    assert.equal(v.flags._ageha_purikura_history.length, 2, 'Declining does not create a photo');
    assert.equal(v.keepsakes.filter(id => id === 'ryuji_purikura').length, 1);
    await page.evaluate(async () => {
      const { purikuraGuests } = await import('./js/chapters/ch2-purikura.js');
      __remake.state.slot = 0; __remake.state.met.kumicho = false;
      window.__unknownPhotoGuests = purikuraGuests({ id: 'ch2_ageha', kind: 'rival', charId: 'ageha' });
    });
    assert.deepEqual(await page.evaluate(() => __unknownPhotoGuests), [], 'Unacquainted guests are excluded');
    assert.equal(await page.evaluate(() => { __remake.state.day += 1; return window.__ryujiShopStatus().ok; }), true);
  });

  // 小さい縦画面でも、配達後の再訪で「地図へ戻る」を選べる。
  await check('small-portrait-city-map-and-stop-controls', async page => {
    await setup(page, { knownTrpg: false });
    await begin(page);
    await visit(page, 'kuraudo');
    await go(page, spots.kuraudo);
    await page.locator('[data-test="vt-ch2-main-inside"]').tap({ trial: true });
    await page.locator('[data-test="vt-ch2-main-back-map"]').tap();
    await page.locator(cityMap).waitFor();
    assert.equal(await statusOf(page, 'kuraudo'), 'お届け済み');
  }, { viewport: { width: 320, height: 568 } });
});
