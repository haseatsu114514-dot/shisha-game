// #5332: 好感度イベントのダイジェスト（交流の記録）。実際の会話エンジンで台本を最後まで読んだ時だけ、読んだ枝
// （大会の前・後）に合う1件が残ること、中断・途中までの再生・LOAD後の古い会話では残らないこと、保存して読み直しても
// 残ること、縦画面の MENU（人間関係 →「交流の記録」）で新しい順の一覧と3項目の詳細が読めること、
// タイトルの BONDS（再開するセーブに記録があるときだけ）で前回の1件と好感度が、セーブを読み込まずに見られることを確かめる。
// 縦画面 390×844 と 320×568。原稿の決まりは remake/test/relationship_digests.mjs。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";

const t = id => `[data-test="${id}"]`;
const entry = `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1`;
const TALL = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const SMALL = { ...TALL, viewport: { width: 320, height: 568 } };
const options = { pageEntry: entry, pageReadySelector: t("vt-title-new") };

/** 本物の会話エンジンを自動送りだけ速めて読む準備。保存・報酬・記録は本番の処理。 */
async function arm(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const vn = await import("./js/vn/engine.js");
    const chapter = await import("./js/chapters/ch1.js");
    const digests = await import("./js/core/relationship-digests.js");
    chapter.setupHooks();
    vn.vnTest.turbo = true;
    vn.vnTest.choose = () => 0;
    window.digestProbe = { core, vn, digests };
  });
}

/** 第1章 DAY5 の昼に、記録を持った保存から MENU の人間関係を開く。 */
async function openPeople(page, log) {
  await page.evaluate(async log => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { chapter: 1, phase: "daily", day: 5, slot: 0 });
    for (const id of ["tsumugi", "rio", "adam", "naru", "minto"]) s.met[id] = true;
    s.relationshipDigests = log;
    document.body.dataset.screen = "daily";
    void (await import("./js/daily/menu.js")).openMenu({ tab: "people", canSave: () => true });
  }, log);
  await page.locator(t("sheet-menu-people")).waitFor();
}

/** 再開するセーブ（オートセーブ）だけを書いてタイトルを開き直す。log が null なら記録の無い旧保存。 */
async function titleWithSave(page, log, { lovers = [] } = {}) {
  await page.evaluate(async ({ log, lovers }) => {
    const core = await import("./js/core/state.js");
    const s = core.newState();
    Object.assign(s, { chapter: 1, phase: "daily", day: 5, slot: 0, savedAt: Date.now(), lovers });
    for (const id of ["tsumugi", "rio", "adam", "naru", "minto"]) s.met[id] = true;
    Object.assign(s.affinity, { tsumugi: 22, rio: 40 });
    if (log) s.relationshipDigests = log; else delete s.relationshipDigests;
    localStorage.setItem(core.SAVE_KEY, JSON.stringify(s));
  }, { log, lovers });
  await page.reload({ waitUntil: "load" });
  await page.locator(`.vt-tt-ready ${t("vt-title-continue")}:enabled`).waitFor();
}

/** 詳細の各文が、縦の画面で2行に収まる（VPL29: 画面に一度に出す文は2行まで）。 */
async function partLines(page) {
  // 舞台は縮めて映すので、縮める前の高さ（offsetHeight）と行の高さで数える。
  return page.locator(".gal-digest-part p").evaluateAll(nodes => nodes.map(node =>
    Math.round(node.offsetHeight / parseFloat(getComputedStyle(node).lineHeight))));
}

await sourceStageSuite("relationship-digests", async check => {
  await check("engine-records-read-branch", async page => {
    await arm(page);
    const result = await page.evaluate(async () => {
      const { core, vn, digests } = window.digestProbe;
      const ids = () => core.state.relationshipDigests.map(e => e.id);
      const out = {};
      // 第1章の大会前: 大会前の枝のダイジェスト。章と日の見出しも残る。
      core.newGame();
      Object.assign(core.state, { chapter: 1, phase: "daily", day: 4 });
      await vn.play("ch1_sumi_secret");
      out.before = core.state.relationshipDigests.slice();
      // 同じ台本を第2章（第1章の大会後）で読むと、大会後の枝の件になる。大会前の件は前に残る。
      Object.assign(core.state, { chapter: 2, phase: "daily" });
      await vn.play("ch1_sumi_secret");
      out.after = ids();
      // つむぎの最初の会話は第4章の大会の前後で分かれる（第5章では大会後の枝）。
      Object.assign(core.state, { chapter: 5, phase: "daily" });
      await vn.play("ch1_tsumugi_first");
      out.tsumugi = ids().at(-1);
      // 枝の無い会話も残る。原稿の無い会話・途中で区切った再生・中断は残さない。
      await vn.play("ch1_rio_first");
      const before = ids().length;
      await vn.play("ch1_tsumugi_research");
      await vn.play("ch1_adam_second", { toLine: 3 });
      const controller = new AbortController();
      const cancelled = vn.play("ch1_adam_first", { signal: controller.signal });
      controller.abort();
      await cancelled;
      out.untouched = ids().length === before;
      // 保存して読み直しても、読んだ順のまま残る。
      core.save();
      out.loaded = core.load().relationshipDigests.map(e => e.id);
      out.latest = digests.relationshipDigestLog(core.state)[0]?.digest.title;
      return out;
    });
    assert.deepEqual(result.before, [{ id: "ch1_sumi_secret_before", chapter: 1, when: "DAY 4" }]);
    assert.deepEqual(result.after, ["ch1_sumi_secret_before", "ch1_sumi_secret_after"]);
    assert.equal(result.tsumugi, "ch1_tsumugi_first_after");
    assert(result.untouched, "原稿の無い会話・途中までの再生・中断では残さない");
    assert.deepEqual(result.loaded, ["ch1_sumi_secret_before", "ch1_sumi_secret_after", "ch1_tsumugi_first_after", "ch1_rio_first"]);
    assert.equal(result.latest, "モルモットの契約", "最後に読んだ件が先頭（前回）");
  }, { ...TALL, ...options });

  await check("choice-and-flag-endings-pick-their-own-digest", async page => {
    // 選択や条件で終わり方が分かれる台本は、読んだ終わり方の1件だけが残る（読んでいない終わり方の文を出さない）。
    await arm(page);
    const result = await page.evaluate(async () => {
      const { core, vn } = window.digestProbe;
      const last = () => core.state.relationshipDigests.at(-1)?.id;
      const out = {};
      core.newGame();
      Object.assign(core.state, { chapter: 1, phase: "daily", day: 4 });
      vn.vnTest.choose = () => 0;
      await vn.play("ch1_rio_bond_question");
      out.personal = last();
      vn.vnTest.choose = () => 1;
      await vn.play("ch1_rio_bond_question");
      out.work = last();
      vn.vnTest.choose = () => 0;
      // LIMEをまだ交換していなければ、交換した終わり方の件。交換済みなら既定の件。
      delete core.state.flags._lime_contact_naru;
      await vn.play("ch1_naru_second");
      out.naruLime = last();
      await vn.play("ch1_naru_second");
      out.naruPlain = last();
      // 第1章の大会後は、煙の絵に猫を描き足す終わり方。
      Object.assign(core.state, { chapter: 2 });
      await vn.play("ch1_tsumugi_second");
      out.tsumugi = last();
      // 恋人の締めくくりは恋人の件。
      core.state.lovers = ["rio"];
      await vn.play("ch1_rio_bond_finale");
      out.rioLover = last();
      // 第2章: 開店前に会っていれば入り直す件、初めて来た店なら出会いの件。
      Object.assign(core.state, { chapter: 2, lovers: [] });
      core.state.flags._samechan_first_encounter = true;
      await vn.play("samechan_shop_first");
      out.samechanReturn = last();
      delete core.state.flags._samechan_first_encounter;
      delete core.state.flags._samechan_nickname_known;
      await vn.play("samechan_shop_first");
      out.samechanNew = last();
      // 恋愛の問いが開いていない締めくくりは友達の件、恋人なら恋人の件。
      await vn.play("hiyori_bond_finale");
      out.hiyoriFriend = last();
      core.state.lovers = ["hiyori"];
      await vn.play("hiyori_bond_finale");
      out.hiyoriLover = last();
      // 第3章の♥3の問いも、選んだ答えの件（第3章の台本は章の入口で読むので、同じ読み込みで足す）。
      const { readDialogues } = await import("./js/core/chapter-data.js");
      const { DB } = await import("./js/core/data.js");
      Object.assign(DB.dialogues, await readDialogues("ch3_mashiro", ["ch3_mashiro_bond_question"]));
      Object.assign(core.state, { chapter: 3, lovers: [] });
      vn.vnTest.choose = () => 1;
      await vn.play("ch3_mashiro_bond_question");
      out.mashiroWork = last();
      vn.vnTest.choose = () => 0;
      await vn.play("ch3_mashiro_bond_question");
      out.mashiroPersonal = last();
      return out;
    });
    assert.deepEqual(result, {
      personal: "ch1_rio_bond_question_personal", work: "ch1_rio_bond_question_work",
      naruLime: "ch1_naru_second_lime", naruPlain: "ch1_naru_second",
      tsumugi: "ch1_tsumugi_second_cat", rioLover: "ch1_rio_bond_finale_lover",
      samechanReturn: "samechan_shop_first_return", samechanNew: "samechan_shop_first",
      hiyoriFriend: "hiyori_bond_finale_friend", hiyoriLover: "hiyori_bond_finale_lover",
      mashiroWork: "ch3_mashiro_bond_question_work", mashiroPersonal: "ch3_mashiro_bond_question_personal",
    });
  }, { ...TALL, ...options });

  await check("old-save-and-load-mid-dialogue", async page => {
    await arm(page);
    const result = await page.evaluate(async () => {
      const { core, vn } = window.digestProbe;
      // 記録の導入前の保存は空から始め、好感度・既読から補わない。
      const old = core.newState();
      delete old.relationshipDigests;
      Object.assign(old, { chapter: 1, phase: "daily", day: 6 });
      old.story.rio = 3; old.affinity.rio = 40;
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
      const loaded = core.load().relationshipDigests;
      // 会話の途中で別の保存を読み込んだら、古い会話の終わりでは新しい保存に書かない。
      core.newGame();
      Object.assign(core.state, { chapter: 1, phase: "daily", day: 2 });
      vn.vnTest.turbo = false;
      const running = vn.play("ch1_rio_first");
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
      core.load();
      vn.vnTest.turbo = true;
      vn.tapAdvance();
      const finished = await Promise.race([running, new Promise(r => setTimeout(() => r(null), 8000))]);
      return { loaded, finished: finished?.id || null, afterLoad: core.state.relationshipDigests };
    });
    assert.deepEqual(result.loaded, []);
    assert.equal(result.finished, "ch1_rio_first", "古い会話は最後まで読み終えた");
    assert.deepEqual(result.afterLoad, []);
  }, { ...TALL, ...options });

  for (const [label, size] of [["menu-list-and-detail-390", TALL], ["menu-list-and-detail-320", SMALL]]) {
    await check(label, async page => {
      await openPeople(page, [
        { id: "ch1_rio_first", chapter: 1, when: "DAY 2" },
        { id: "ch1_adam_first", chapter: 1, when: "DAY 3" },
        { id: "ch1_tsumugi_first_before", chapter: 1, when: "DAY 3" },
        { id: "ch1_rio_second", chapter: 1, when: "DAY 4" },
        { id: "ch1_sumi_secret_before", chapter: 1, when: "DAY 5" },
        { id: "retired_digest", chapter: 1, when: "DAY 5" },
      ]);
      const open = page.locator(t("sheet-menu-relationship-digests"));
      await open.scrollIntoViewIfNeeded();
      await open.tap();
      await page.locator(t("relationship-digests")).waitFor();
      // 新しい順。最後に読んだ件に「前回」。原稿の消えた件は出さない。
      const rows = page.locator(".gal-digest-row");
      assert.equal(await rows.count(), 5);
      assert.equal(await page.locator(t("digest-count")).textContent(), "5件");
      assert.match(await rows.first().innerText(), /閉店後の一台[\s\S]*スミさん・第1章 DAY 5[\s\S]*前回/);
      assert.match(await rows.last().innerText(), /モルモットの契約/);
      for (const row of await rows.all()) {
        const box = await row.boundingBox();
        assert(box.x >= 0 && box.x + box.width <= size.viewport.width + 1, `一覧の行が画面に収まる: ${JSON.stringify(box)}`);
      }
      await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/relationship-digests-${size.viewport.width}-list.png` }).catch(() => {});
      // 相手で絞る。絞った時は「前回」を付けない。
      await page.locator(t("digest-filter-rio")).tap();
      assert.equal(await rows.count(), 2);
      assert.equal(await page.locator(".gal-digest-latest").count(), 0);
      await page.locator(t("digest-filter-all")).tap();
      assert.equal(await rows.count(), 5);
      // 1件を開くと3項目。各文は縦の画面で2行まで。
      await page.locator(t("digest-row-ch1_tsumugi_first_before")).tap();
      const detail = page.locator(t("digest-detail-ch1_tsumugi_first_before"));
      await detail.waitFor();
      assert.deepEqual(await detail.locator("h3").allTextContents(), ["こんな話をしていた", "どう解散したか", "はじめの感想"]);
      assert.match(await detail.innerText(), /常連のつむぎちゃんにローズを運んで/);
      assert.doesNotMatch(await detail.innerText(), /休憩中/, "読んでいない枝（大会後）の文を出さない");
      for (const lines of await partLines(page)) assert(lines <= 2, `詳細の文は2行まで: ${lines}`);
      // 原稿の全件を、この画面幅の詳細に流し込んでも2行に収まる（英字の多い文は字数より幅を取る）。
      const overflow = await page.evaluate(async () => {
        const { DB } = await import("./js/core/data.js");
        const parts = [...document.querySelectorAll(".gal-digest-part p")];
        const keep = parts.map(p => p.textContent);
        const bad = [];
        for (const d of DB.relationshipDigests.digests) {
          ["talk", "parting", "impression"].forEach((key, i) => {
            parts[i].textContent = d[key];
            const lines = Math.round(parts[i].offsetHeight / parseFloat(getComputedStyle(parts[i]).lineHeight));
            if (lines > 2) bad.push(`${d.id}.${key}: ${lines}行`);
          });
        }
        parts.forEach((p, i) => { p.textContent = keep[i]; });
        return bad;
      });
      assert.deepEqual(overflow, [], "原稿の文は縦画面の詳細で2行まで");
      const back = page.locator(t("digest-back"));
      const box = await back.boundingBox();
      assert(box.y + box.height <= size.viewport.height + 1, "一覧へ戻るボタンが画面に収まる");
      await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/relationship-digests-${size.viewport.width}-detail.png` }).catch(() => {});
      await back.tap();
      await page.locator(t("digest-row-ch1_sumi_secret_before")).waitFor();
      // 閉じると人間関係のタブへ戻る。
      await page.locator(t("digest-close")).tap();
      await page.locator(t("relationship-digests")).waitFor({ state: "detached" });
      await page.locator(t("sheet-menu-people")).waitFor();
    }, { ...size, ...options });
  }

  for (const [label, size] of [["title-bonds-390", TALL], ["title-bonds-320", SMALL]]) {
    await check(label, async page => {
      await titleWithSave(page, [
        { id: "ch1_rio_first", chapter: 1, when: "DAY 2" },
        { id: "ch1_tsumugi_first_before", chapter: 1, when: "DAY 4" },
        { id: "retired_digest", chapter: 1, when: "DAY 5" },
      ], { lovers: ["rio"] });
      // CONTINUE のすぐ下に出て、行の注記は前回の1件。決定の初期位置は CONTINUE のまま。
      const rows = await page.locator(".vt-tt-item").evaluateAll(ns => ns.map(n => n.dataset.test));
      assert.deepEqual(rows.slice(0, 3), ["vt-title-new", "vt-title-continue", "vt-title-bonds"]);
      assert.equal(await page.locator('.vt-tt-item[aria-current="true"]').getAttribute("data-test"), "vt-title-continue");
      const bonds = page.locator(t("vt-title-bonds"));
      assert.equal(await bonds.locator(".vt-tt-note").textContent(), "前回 つむぎ「窓辺の猫」");
      const menuBox = await page.locator(t("vt-title-menu")).boundingBox();
      assert(menuBox.y + menuBox.height <= size.viewport.height + 1, `タイトルの行が画面に収まる: ${JSON.stringify(menuBox)}`);
      await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/relationship-digests-${size.viewport.width}-title.png` }).catch(() => {});
      const bootDay = await page.evaluate(async () => (await import("./js/core/state.js")).state?.day ?? null);
      await bonds.tap();
      const card = page.locator(t("title-bonds-last"));
      await card.waitFor();
      assert.match(await card.innerText(), /窓辺の猫[\s\S]*つむぎ・第1章 DAY 4/);
      assert.deepEqual(await card.locator("dt").allTextContents(), ["こんな話をしていた", "どう解散したか", "はじめの感想"]);
      assert.doesNotMatch(await card.innerText(), /休憩中/, "読んでいない枝（大会後）の文を出さない");
      const lines = await card.locator("dd").evaluateAll(nodes => nodes.map(node =>
        Math.round(node.offsetHeight / parseFloat(getComputedStyle(node).lineHeight))));
      for (const n of lines) assert(n <= 2, `前回の各文は2行まで: ${n}`);
      assert.equal(await page.locator(t("title-bonds-save")).textContent(), "第1章　DAY 5・昼");
      // 原稿の全件を、この画面幅の「前回の交流」に流し込んでも2行に収まる。
      const overflow = await page.evaluate(async () => {
        const { DB } = await import("./js/core/data.js");
        const parts = [...document.querySelectorAll(".gal-bonds-parts dd")];
        const keep = parts.map(p => p.textContent);
        const bad = [];
        for (const d of DB.relationshipDigests.digests) {
          ["talk", "parting", "impression"].forEach((key, i) => {
            parts[i].textContent = d[key];
            const lines = Math.round(parts[i].offsetHeight / parseFloat(getComputedStyle(parts[i]).lineHeight));
            if (lines > 2) bad.push(`${d.id}.${key}: ${lines}行`);
          });
        }
        parts.forEach((p, i) => { p.textContent = keep[i]; });
        return bad;
      });
      assert.deepEqual(overflow, [], "原稿の文はタイトルの前回の交流で2行まで");
      // 好感度は会った相手だけ。恋人は♥5。
      const people = page.locator(".gal-bonds-person");
      assert.equal(await people.count(), 6);
      assert.equal(await page.locator(`${t("title-bonds-person-tsumugi")} .gal-bonds-hearts`).getAttribute("aria-label"), "好感度 ♥2");
      assert.equal(await page.locator(`${t("title-bonds-person-rio")} .gal-bonds-hearts`).getAttribute("aria-label"), "恋人（♥5）");
      await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/relationship-digests-${size.viewport.width}-title-bonds.png` }).catch(() => {});
      // 全件は MENU と同じ一覧。閉じると前回の画面へ、もう一度閉じるとタイトルへ戻る。
      const all = page.locator(t("title-bonds-all"));
      await all.scrollIntoViewIfNeeded();
      const allBox = await all.boundingBox();
      assert(allBox.y + allBox.height <= size.viewport.height + 1, "全件を見るボタンが画面に収まる");
      assert.equal(await all.textContent(), "記録をすべて見る（2件）");
      await all.tap();
      await page.locator(t("digest-row-ch1_rio_first")).waitFor();
      assert.equal(await page.locator(".gal-digest-row").count(), 2);
      await page.locator(t("digest-close")).tap();
      await page.locator(t("title-bonds-last")).waitFor();
      await page.locator(t("title-bonds-close")).tap();
      await page.locator(t("title-bonds")).waitFor({ state: "detached" });
      await page.locator(`.vt-tt-ready ${t("vt-title-bonds")}`).waitFor();
      // タイトルで見ただけでは、セーブを読み込まない。
      assert.equal(await page.evaluate(async () => (await import("./js/core/state.js")).state?.day ?? null), bootDay);
      assert.equal(await page.locator(t("vt-title")).count(), 1);
    }, { ...size, ...options });
  }

  await check("title-without-record", async page => {
    // 記録の導入前の保存・まだ1件も読んでいない保存では、タイトルに行を出さない。
    await titleWithSave(page, null);
    assert.equal(await page.locator(t("vt-title-bonds")).count(), 0);
    await titleWithSave(page, [{ id: "retired_digest", chapter: 1, when: "DAY 5" }]);
    assert.equal(await page.locator(t("vt-title-bonds")).count(), 0);
    // 記録だけ書き換えた別タブの壊れた値も、行を出さず落ちない。
    await titleWithSave(page, "broken");
    assert.equal(await page.locator(t("vt-title-bonds")).count(), 0);
  }, { ...SMALL, ...options });

  await check("menu-empty", async page => {
    await openPeople(page, []);
    await page.locator(t("sheet-menu-relationship-digests")).scrollIntoViewIfNeeded();
    await page.locator(t("sheet-menu-relationship-digests")).tap();
    await page.locator(t("digest-empty")).waitFor();
    assert.equal(await page.locator(t("digest-count")).textContent(), "0件");
    assert.equal(await page.locator(".gal-digest-tabs").count(), 0, "記録が無ければ絞り込みを出さない");
    await page.keyboard.press("Escape");
    await page.locator(t("relationship-digests")).waitFor({ state: "detached" });
    await page.locator(t("sheet-menu-people")).waitFor();
  }, { ...SMALL, ...options });
}, { entry, readySelector: t("vt-title-new") });
