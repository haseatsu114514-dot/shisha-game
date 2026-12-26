'use strict';

// 同じセーブ状態から本編の関数を呼ぶ。移動先の表示は measure.cjs が selector で判定する。
const test = id => '[data-test="' + id + '"]';
const vn = '.vt-shell[data-scene="vn"] .vt-text:not(:empty)';
const fixtures = {};
function add(key, selector, then) {
  fixtures[key] = {
    selector,
    async enter(page) {
      await page.evaluate(enterScene, key);
      if (then) await then(page);
    },
  };
}

// page.evaluate 内で実行する。シーンの終了やプレイヤーの選択を待つ Promise は返さない。
async function enterScene(key) {
  if (key === 'gallery') {
    void (await import('./js/scenes/gallery.js')).openGallery();
    return;
  }
  if (key === 'config') {
    document.querySelector('[data-test=vt-title-config]').click();
    return;
  }
  const core = await import('./js/core/state.js');
  const s = core.newGame();
  Object.assign(s, { phase: 'daily', chapter: 1, day: 5, slot: 0, money: 42000, stamina: 80, weatherSeed: 1234 });
  Object.assign(s.flags, {
    _morning_5: true, _errand_scout_done: true, _delivery_adam_done: true,
    _delivery_minto_done: true, _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true,
    _vertical_map_tutorial_done: true, _award_tutorial: 4,
  });

  // 2〜5章は直前の章をクリア済みにし、本編の進行処理で各章の代表場面まで進める。
  if (/^ch[2-5]$/.test(key)) {
    const n = Number(key[2]);
    s.chapter = n - 1;
    s.phase = 'cleared';
    s.day = [0, 0, 14, 28, 42, 50][n];
    for (let i = 1; i < n; ++i) s.flags['_ch' + i + '_cleared'] = true;
    if (n === 3) Object.assign(s.flags, {
      _ch2_read_ch2_tournament_ageha_heart: true,
      _ch2_tournament: { stage: 'complete', attempts: 1, history: [{ rank: 1, total: 88 }] },
    });
    const progress = await import('./js/chapters/' + key + '-progress.js');
    const suffix = ['', '', 'Two', 'Three', 'Four', 'Five'][n];
    if (!progress['advanceToChapter' + suffix](s)) throw Error('Invalid chapter seed ' + key);
    s.flags[['', '', '_ch2_day1', '_ch3_intro', '_ch4', '_ch5'][n]].titleSeen = true;
    if (n === 2) s.flags._ch2_day1.stage = 'arrival';
    if (n === 3) s.flags._ch3_prep.step = 1;
    if (n === 4) {
      s.flags._overseas_companion = { decided: true, companion: null, supports: ['mashiro'] };
      s.day = s.flags._ch4.startDay;
      Object.assign(s.flags._ch4, { stage: 2, read: { ch4_sumi_training: true, ch4_strategy: true } });
      s.flags._ch4_strategy = 'sakura';
      if (!progress.departChapterFour(s)) throw Error('Invalid Dubai departure');
    }
    void (await import('./js/chapters/ch1.js')).resumeGame();
    return;
  }

  const ui = await import('./js/core/ui.js');
  ui.clearScreen();
  if (key === 'duel' || key === 'tournament') {
    const { playBattleVersus } = await import('./js/chapters/battle-versus.js');
    (await import('./js/core/audio.js')).unlockAudio({ warm: false });
    if (key === 'duel') void playBattleVersus(['hajime', 'naru'], null);
    else {
      Object.assign(s, { chapter: 4, phase: 'tournament', day: 50 });
      const { ENTRANCE_CARDS } = await import('./js/chapters/tournament-entrance.js');
      const ids = ['hajime', ...ENTRANCE_CARDS[4].filter(c => c.id !== 'hajime').map(c => c.id)];
      void playBattleVersus(ids, null, 4);
    }
    return;
  }
  if (key === 'axe') {
    void (await import('./js/minigames/axe.js')).runAxeThrow({
      host: document.querySelector('#stage'), mode: 'practice',
    });
    return;
  }
  if (key === 'ch1') {
    s.day = 3;
    (await import('./js/chapters/ch1.js')).setupHooks();
    void (await import('./js/vn/engine.js')).play('ch1_naru_first', { bg: 'res://assets/backgrounds/kemurikusa.png' });
    return;
  }

  // 日常画面に表示する顔、連絡先、絆の値を固定する。
  for (const id of ['minto', 'naru', 'adam', 'tsumugi', 'rio']) s.met[id] = true;
  s.contacts.push('minto', 'naru', 'tsumugi', 'adam');
  Object.assign(s.affinity, { minto: 40, sumi: 22, naru: 12, tsumugi: 66 });
  if (key === 'map') {
    (await import('./js/chapters/ch1.js')).setupHooks();
    void (await import('./js/daily/map.js')).chooseSpot();
  } else if (key === 'tonari') {
    void (await import('./js/daily/tonari.js')).tonariMenu();
  } else if (key === 'shopGreeting' || key === 'shop' || key === 'shopGear') {
    // 1章ではリオの挨拶、5章では商品棚を開く。
    if (key !== 'shopGreeting') Object.assign(s, { chapter: 5, day: 51 });
    void (await import('./js/daily/shop.js')).openShop({ direct: true });
  } else if (['menu', 'people', 'items', 'status', 'equipment'].includes(key)) {
    s.owned.push('suyaki_hagal', 'kumogama_phunnel', 'suyaki_minto');
    document.body.dataset.screen = 'daily';
    const tab = ['menu', 'equipment'].includes(key) ? 'agenda' : key;
    void (await import('./js/daily/menu.js')).openMenu({ tab });
  } else if (key === 'practice') {
    localStorage.setItem('suien_step_intro', 'off');
    const { addFlavorStock } = await import('./js/daily/shop.js');
    const { newSession, openBench } = await import('./js/craft/session.js');
    const flavors = [
      'mint', 'lemon', 'orange', 'blueberry', 'strawberry', 'grape', 'watermelon', 'pineapple', 'cinnamon', 'peach',
    ];
    for (const id of flavors) addFlavorStock(id, 50);
    const cs = newSession('rehearsal');
    openBench(cs, { steps: [['mix', '配合']] });
    void (await import('./js/craft/steps.js')).stepMix(cs);
  } else if (key === 'lime') {
    const { DB } = await import('./js/core/data.js');
    for (const sender of ['adam', 'naru']) {
      const msg = structuredClone(DB.lime.find(m => m.sender === sender));
      s.inbox.push({
        id: msg.id, originId: msg.id, day: s.day, chapter: s.chapter, msg,
        read: false, done: false, replyState: 'waiting', log: [],
      });
    }
    ui.showScreen('map');
    void (await import('./js/daily/phone.js')).openLime();
  } else throw Error('Unknown screen ' + key);
}

// 4・5章の続行ボタンと装備の選択操作は表示時間に含める。
for (const key of ['ch1', 'ch2', 'ch3']) add(key, vn);
for (const key of ['ch4', 'ch5']) add(key, vn, async page => {
  await page.locator(test('vt-' + key + '-continue')).click();
});
add('map', '.vt-shell[data-scene=map] [data-test=vt-pin-tonari]');
add('tonari', test('vt-tonari-customer'));
add('shopGreeting', vn);
add('shop', test('sheet-shop-tab-flavor') + '[aria-pressed=true]');
add('shopGear', test('sheet-shop-tab-equip') + '[aria-pressed=true]', page =>
  page.locator(test('sheet-shop-tab-equip')).click());
add('menu', test('sheet-menu-agenda'));
for (const key of ['people', 'items', 'status']) {
  add(key, test('vt-chip-tab-' + key) + '[aria-pressed=true]');
}
add('equipment', '.vt-loadout-art img', async page => {
  for (const id of ['loadout', 'change', 'slot-bowl']) await page.locator(test('sheet-menu-' + id)).click();
});
add('practice', test('vt-mix-ok'));
add('lime', test('sheet-lime-chat-adam'));
add('gallery', test('gallery-close'));
add('config', test('sheet-cfg-close'));
add('duel', '.battle-vs[data-count="2"]');
add('tournament', '.battle-vs[data-count="4"]');
add('axe', '.axe-rush .ar-field button');

module.exports = fixtures;
