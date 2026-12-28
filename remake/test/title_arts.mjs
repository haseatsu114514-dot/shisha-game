// 縦タイトルの個人絵10人分の切替・再表示・通信失敗と、目録に登録された個人絵の読込を実画面で確認。
import { savePortrait } from "./browser/portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { sourceStageSuite, baseURL, storageSnapshot } from "./browser/support.mjs";

const portrait = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const short = { ...portrait, viewport: { width: 320, height: 568 } };
const fallback = "title_art_keyvisual_01.webp";
const newPortraits = ["ageha", "minto"];
const output = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser", "title-variants");
fs.mkdirSync(output, { recursive: true });

async function portraitFiles(page) {
  const { files, originals } = await page.evaluate(async () => {
    const { TITLE_ART_CHARACTERS, TITLE_KEY_VISUALS, titleArtFile } = await import("./js/core/title-art-unlock.js");
    return {
      files: Object.fromEntries(TITLE_ART_CHARACTERS.map(id => [id, titleArtFile(id)])),
      originals: TITLE_KEY_VISUALS,
    };
  });
  assert.deepEqual(Object.keys(files).sort(), Object.keys(originals).sort());
  assert.equal(new Set(Object.values(files)).size, 10);
  for (const [id, file] of Object.entries(files)) {
    assert.match(file, /^[^/]+\.webp$/);
    assert(!file.startsWith("title_art_scene_") && file !== fallback, id);
    const original = originals[id].replace(/\.png$/, ".webp");
    if (newPortraits.includes(id)) assert.notEqual(file, original, id);
    else assert.equal(file, original, id);
  }
  return files;
}

// 縦版は #stage を描画しない。モデル更新が実際の img に届き、表示できる状態まで待つ。
async function displayedArt(page, previous = "") {
  await page.waitForFunction(last => {
    const img = document.querySelector(".vt-tt-art");
    return img?.complete && img.naturalWidth > 0 && img.currentSrc.split("/").pop() !== last;
  }, previous);
  return page.locator(".vt-tt-art").evaluate(async img => {
    await img.decode();
    return img.currentSrc.split("/").pop();
  });
}

async function assertMenuFits(page, expectedRows = 5) {
  const items = page.locator(".vt-tt-item");
  const clipped = await items.evaluateAll(rows => {
    const shell = document.querySelector(".vt-shell").getBoundingClientRect();
    return rows.filter(row => {
      const r = row.getBoundingClientRect();
      return !r.width || !r.height || r.left < Math.max(shell.left, 0) - 1 || r.top < Math.max(shell.top, 0) - 1
        || r.right > Math.min(shell.right, innerWidth) + 1 || r.bottom > Math.min(shell.bottom, innerHeight) + 1
        || row.scrollWidth > row.clientWidth + 1 || row.scrollHeight > row.clientHeight + 1;
    }).map(row => row.dataset.test);
  });
  assert.equal(await items.count(), expectedRows);
  assert.deepEqual(clipped, [], "Clipped title controls");
  assert(await items.evaluateAll(rows => {
    const boxes = rows.map(row => row.getBoundingClientRect());
    return boxes.every((box, i) => box.left === boxes[0].left && box.right === boxes[0].right
      && (!i || box.top >= boxes[i - 1].bottom - 1));
  }), "Title controls should form a single vertical column");
}

await sourceStageSuite("title-arts", async (check) => {
  await check("title-menu-opens-before-slow-art-and-falls-back-on-error", async page => {
    const pattern = "**/slow-title-art-test.png";
    let failImage;
    const pending = new Promise(resolve => { failImage = resolve; });
    await page.route(pattern, async route => {
      await pending;
      await route.abort();
    });
    try {
      await page.evaluate(async () => {
        const loader = await import("./js/scenes/title-art.js");
        const title = await import("./js/scenes/title.js");
        title.showTitle(await loader.prepareTitleArt({
          character: "slow-test", file: "slow-title-art-test.png", url: "./slow-title-art-test.png",
        }, 30));
      });
      await page.locator('.vt-tt-art[src$="slow-title-art-test.png"]').waitFor();
      assert(await page.locator('.vt-tt-ready [data-test="vt-title-new"]').isEnabled());
      failImage();
      await page.locator(`.vt-tt-art[src$="${fallback}"]`).waitFor();
      assert.equal(await displayedArt(page), fallback);
    } finally {
      failImage();
      await page.unroute(pattern);
    }
  }, {
    ...portrait,
    ignoreFailedResource: failure => /^net::ERR_FAILED https?:\/\/[^ ]+\/slow-title-art-test\.png$/.test(failure),
  });

  await check("boot-and-random", async page => {
    let previous = await displayedArt(page);
    const timing = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      return { count: resources.length, images: resources.filter(entry => entry.name.includes("/title_arts/")).map(entry => entry.name) };
    });
    assert(timing.count < 2048, "Resource Timing buffer filled before title-image measurement");
    assert.equal(timing.images.length, 1, "Boot must load exactly one selected title image");
    const before = await storageSnapshot(page);
    assert(timing.images[0].endsWith(previous), "Boot should only fetch the displayed art");
    const portraits = await portraitFiles(page);
    const files = Object.values(portraits);
    assert(files.includes(previous), previous);
    const round = new Set([previous]);
    // 起動時の1枚から2巡＋次の1枚まで。周が替わる境でも同じ絵を連続で出さない。
    for (let i = 0; i < files.length * 2; i++) {
      const { character, file } = await page.evaluate(async () => {
        const title = await import("./js/scenes/title.js");
        const loader = await import("./js/scenes/title-art.js");
        const art = loader.pickTitleArt();
        title.showTitle(await loader.prepareTitleArt(art));
        return { character: art.character, file: art.file };
      });
      assert.notEqual(file, previous, "The same portrait appeared on consecutive title visits");
      assert.equal(file, portraits[character], character);
      assert.equal(await displayedArt(page, previous), file, "The selected portrait failed to decode");
      assert(!round.has(file), `Repeated ${file} before the end of the round`);
      round.add(file);
      if (round.size === files.length) {
        assert.deepEqual(round, new Set(files));
        round.clear();
      }
      previous = file;
    }
    // 再描画だけでは抽選し直さない。描画前のモデルと、外枠に反映された画像の両方で確認する。
    for (let i = 0; i < 3; i++) {
      const url = await page.evaluate(async () => {
        const title = await import("./js/scenes/title.js");
        title.showTitle();
        return title.getVerticalTitle().artUrl;
      });
      assert(url.endsWith(previous), "Closing a menu must keep the same title art");
      assert.equal(await displayedArt(page), previous);
    }
    assert.deepEqual(await storageSnapshot(page), before, "Title selection changed saved progress");
    // 初めて開いた時は、起動の途中で Service Worker が受け持ちを始め、それより前に読んだ絵を取り直す。枚数を数えるので止める。
  }, { ...portrait, serviceWorkers: "block" });

  await check("portraits-and-save-changes", async page => {
    const files = await portraitFiles(page);
    const pic = page.locator("button.vt-tt-pic");
    // 新規ゲームの初期面識はスミさんとつむぎ。セーブがないときの全員表示とは区別する。
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(core.newState()));
    });
    await page.reload();
    await page.locator(".vt-tt-ready").waitFor();
    const first = await displayedArt(page);
    await pic.tap();
    assert.deepEqual(new Set([first, await displayedArt(page, first)]), new Set([files.sumi, files.tsumugi]));

    const changeSave = changes => page.evaluate(async changes => {
      const { SAVE_KEY, newState } = await import("./js/core/state.js");
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...newState(), met: {}, ...changes }));
      window.dispatchEvent(new StorageEvent("storage", { key: SAVE_KEY }));
    }, changes);
    // スミさんの連絡先だけがある旧保存。未名乗り・別人の登場・false の記録では増えない。
    const flags = { _intro_ageha_unknown: true, _intro_oneesan: true, _intro_minto: false };
    for (const id of newPortraits) {
      await changeSave({ flags });
      await page.locator(".vt-tt-pic:disabled").waitFor();
      assert.equal(await displayedArt(page), files.sumi);

      // 新たな面識が増えても表示中の絵は残し、次のタップでその人の絵を表示する。
      await changeSave({ met: { [id]: true } });
      await page.locator(".vt-tt-pic:enabled").waitFor();
      assert.equal(await displayedArt(page), files.sumi);
      const before = await storageSnapshot(page);
      await pic.tap();
      assert.equal(await displayedArt(page, files.sumi), files[id], id);
      assert.deepEqual(await storageSnapshot(page), before);
    }

    // あげはが名乗る前と後。旧グループ絵の全員が揃っても、個人絵だけを切り替える。
    const booth = { contacts: [], met: { minto: true, kumicho: true } };
    await changeSave({ ...booth, flags: { _intro_ageha_unknown: true } });
    await page.locator(".vt-tt-pic:disabled").waitFor();
    assert.equal(await displayedArt(page), files.minto);
    await changeSave({ ...booth, flags: { _intro_ageha: true } });
    await page.locator(".vt-tt-pic:enabled").waitFor();
    assert.equal(await displayedArt(page), files.minto);
    await pic.tap();
    assert.equal(await displayedArt(page, files.minto), files.ageha);

    // 知り合いが名簿外の人物だけなら共通絵を表示。保存自体がない場合とは異なる。
    await changeSave({ contacts: [], met: { salaryman: true }, flags });
    await page.locator(".vt-tt-pic:disabled").waitFor();
    assert.equal(await displayedArt(page, files.ageha), fallback);
  }, portrait);

  await check("compact-menu-navigation", async page => {
    const cursor = () => page.locator('.vt-tt-item[aria-current="true"]').getAttribute("data-test");
    const move = async (key, name) => {
      await page.keyboard.press(key);
      await page.locator(`[data-test="vt-title-${name}"][aria-current="true"]`).waitFor();
      assert.equal(await cursor(), "vt-title-" + name);
    };
    await assertMenuFits(page);
    await move("ArrowRight", "new");
    await move("ArrowDown", "gallery"); // つづきからは未解放
    await move("ArrowRight", "gallery");
    await move("ArrowDown", "save-transfer");
    await move("ArrowDown", "config");
    await move("ArrowDown", "new");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const game = core.newGame();
      Object.assign(game, { chapter: 1, phase: "daily", day: 7 });
      game.flags._axe_lesson_done = true;
      core.save();
    });
    await page.reload();
    await page.locator(".vt-tt-ready").waitFor();
    await assertMenuFits(page, 6);
    assert.equal(await cursor(), "vt-title-continue");
    await move("ArrowDown", "extra");
    await move("ArrowLeft", "extra");
    await move("ArrowDown", "gallery");
    await move("ArrowDown", "save-transfer");
    await move("ArrowDown", "config");
    await move("ArrowDown", "new");
    await move("ArrowUp", "config");
    await move("ArrowDown", "new");
    await move("ArrowDown", "continue");
  }, short);

  for (const [label, options] of [["portrait", portrait], ["short", short]]) {
    await check(`tap-${label}`, async page => {
      const before = await storageSnapshot(page);
      const pic = page.locator("button.vt-tt-pic");
      assert(await pic.isEnabled());
      // 先頭以外の行を選択しておき、絵を切り替えても選択が変わらないことを確かめる。
      const config = page.locator('[data-test="vt-title-config"]');
      await config.focus();
      assert.equal(await config.getAttribute("aria-current"), "true");
      const files = Object.values(await portraitFiles(page));
      let file = await displayedArt(page);
      const seen = new Set();
      assert.equal(files.length, 10);
      for (let i = 0; i < files.length; i++) {
        if (i) {
          await pic.tap();
          file = await displayedArt(page, file);
        }
        assert(!seen.has(file), `Tap repeated portrait ${file}`);
        seen.add(file);
        assert.equal(await config.getAttribute("aria-current"), "true");
        await assertMenuFits(page);
        await savePortrait(page, { path: path.join(output, `${label}-${file}.png`), animations: "disabled" });
      }
      assert.deepEqual(seen, new Set(files));
      assert.deepEqual(await storageSnapshot(page), before, "Tapping the art changed saved progress");
    }, options);

    // 一台勝負なども個人絵を参照するので、タイトルの抽選対象に限らず目録の全件を検査する。
    await check(`character-assets-${label}`, async page => {
      const arts = await page.evaluate(() => __remake.DB.manifest.titleArts);
      assert.equal(arts.length, 34);
      const sharkOwner = arts.find(art => art.file.endsWith("_01_shishark_test_run.png")).character;
      assert.deepEqual([...new Set(arts.map(art => art.character))].sort(), ["ageha", "hiyori", sharkOwner, "mashiro", "minto", "rio", "tsumugi", "sumi", "naru", "adam"].sort());
      assert.deepEqual(arts.filter(art => art.character === "hiyori").map(art => art.file).sort(), [
        "title_art_hiyori_01_twilight_walk.png", "title_art_hiyori_02_window_pause.png", "title_art_hiyori_03_after_rain.png",
        "title_art_hiyori_04_daylight_bookshop.png", "title_art_hiyori_05_ramen_break.png", "title_art_hiyori_06_riverside_hoodie.png",
      ]);
      // #1243 のオーナー選定で初めて採用された3人のうち、なるは選定アートが唯一のタイトル絵。スミは画像選別（PR #2105）で1枚追加。
      assert.deepEqual(arts.filter(art => art.character === "sumi").map(art => art.file), ["title_art_sumi_01_own_clay_bowl.png", "title_art_sumi_02_coal_tending.png"]);
      assert.deepEqual(arts.filter(art => art.character === "naru").map(art => art.file), ["title_art_naru_01_bakery_morning.png"]);
      // アダムは選定アートに加え、拡充候補（Draft PR #1387）から追加採用された1枚を持つ。
      assert.deepEqual(arts.filter(art => art.character === "adam").map(art => art.file), ["title_art_adam_01_sunset_proclamation.png", "title_art_adam_02_twin_apple_throne.png"]);
      assert.ok(!arts.some(art => art.file.includes("rio_02")), "The refinement-pending Rio image was adopted");
      const before = await storageSnapshot(page);
      for (const art of arts) {
        await page.evaluate(async art => {
          const data = await import("./js/core/data.js");
          const title = await import("./js/scenes/title.js");
          const loader = await import("./js/scenes/title-art.js");
          const loaded = await loader.prepareTitleArt({ ...art, url: data.assetUrl(`ui/title_arts/${art.file}`) });
          title.showTitle(loaded);
        }, art);
        const shown = art.file.replace(/\.png$/, ".webp");
        await page.locator(`.vt-tt-art[src$="${shown}"]`).waitFor();
        assert.equal(await displayedArt(page), shown, "The image fell back instead of decoding");
        await assertMenuFits(page);
      }
      assert.deepEqual(await storageSnapshot(page), before);
    }, options);
  }
}, {
  entry: new URL("?look=vertical&verticalOnly=1", baseURL).href,
  readySelector: ".vt-tt-ready",
  // Startup exceeds the default 250 entries. Allocate before navigation so the
  // selected image stays observable; keep the exactly-one-image assertion.
  initScript: () => performance.setResourceTimingBufferSize(2048),
});
