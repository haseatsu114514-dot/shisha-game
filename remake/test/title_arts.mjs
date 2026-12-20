// 縦タイトルの場面切替・再表示・通信失敗と、個人絵41枚の読込を実際の画面で確認。
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { suite, baseURL, storageSnapshot } from "./browser/support.mjs";

const portrait = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const short = { ...portrait, viewport: { width: 320, height: 568 } };
const output = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser", "title-variants");
fs.mkdirSync(output, { recursive: true });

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
  const clipped = await page.locator(".vt-tt-item").evaluateAll(rows => {
    const shell = document.querySelector(".vt-shell").getBoundingClientRect();
    return rows.filter(row => {
      const r = row.getBoundingClientRect();
      return !r.width || !r.height || r.left < Math.max(shell.left, 0) - 1 || r.top < Math.max(shell.top, 0) - 1
        || r.right > Math.min(shell.right, innerWidth) + 1 || r.bottom > Math.min(shell.bottom, innerHeight) + 1
        || row.scrollWidth > row.clientWidth + 1 || row.scrollHeight > row.clientHeight + 1;
    }).map(row => row.dataset.test);
  });
  assert.equal(await page.locator(".vt-tt-item").count(), expectedRows);
  assert.deepEqual(clipped, [], "Clipped title controls");
}

await suite("title-arts", async (check) => {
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
      await page.locator('.vt-tt-art[src$="title_art_scene_opening.webp"]').waitFor();
      assert.equal(await displayedArt(page), "title_art_scene_opening.webp");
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
      return { count: resources.length, images: resources.filter(entry => /\/title_arts\/title_art_/.test(entry.name)).map(entry => entry.name) };
    });
    assert(timing.count < 2048, "Resource Timing buffer filled before title-image measurement");
    assert.equal(timing.images.length, 1, "Boot must load exactly one selected title image");
    const before = await storageSnapshot(page);
    assert(timing.images[0].endsWith(previous), "Boot should only fetch the displayed art");
    const scenes = await page.evaluate(async () => (await import("./js/core/title-art-unlock.js")).TITLE_SCENES);
    const files = scenes.map(scene => `title_art_scene_${scene.id}.webp`);
    assert.equal(scenes.length, 13);
    assert.equal(new Set(files).size, 13);
    assert(scenes.every(scene => new Set(scene.cast).size >= 2), "Every scene needs at least two characters");
    const cast = scenes.flatMap(scene => scene.cast).sort();
    const intros = await page.evaluate(() => ({
      characters: Object.values(__remake.DB.characters).filter(c => c.intro_cutin).map(c => c.id).sort(),
      art: Object.keys(__remake.DB.manifest.introArt).sort(),
    }));
    assert.equal(cast.length, 33);
    assert.equal(new Set(cast).size, 33);
    assert.deepEqual(cast, intros.characters);
    assert.deepEqual(cast, intros.art);
    const round = new Set([previous]);
    // 起動時の1枚から2巡＋次の1枚まで（27枚）。周が替わる境でも同じ絵を連続で出さない。
    for (let i = 0; i < files.length * 2; i++) {
      const selected = await page.evaluate(async () => {
        const title = await import("./js/scenes/title.js");
        const loader = await import("./js/scenes/title-art.js");
        const art = loader.pickTitleArt();
        title.showTitle(await loader.prepareTitleArt(art));
        return art.file;
      });
      assert.notEqual(selected, previous, "The same scene appeared on consecutive title visits");
      assert(files.includes(selected), selected);
      assert.equal(await displayedArt(page, previous), selected, "The selected scene failed to decode");
      assert(!round.has(selected), `Repeated ${selected} before the end of the round`);
      round.add(selected);
      if (round.size === files.length) {
        assert.deepEqual(round, new Set(files));
        round.clear();
      }
      previous = selected;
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
  }, portrait);

  await check("single-scene-and-save-changes", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(core.newState()));
    });
    await page.reload();
    await page.locator(".vt-tt-ready").waitFor();
    assert.equal(await displayedArt(page), "title_art_scene_opening.webp");
    const pic = page.locator("button.vt-tt-pic");
    assert(await pic.isDisabled(), "No next scene is available yet");
    const changeSave = (met, flags = {}) => page.evaluate(async ({ met, flags }) => {
      const { SAVE_KEY, newState } = await import("./js/core/state.js");
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...newState(), met, flags }));
      window.dispatchEvent(new StorageEvent("storage", { key: SAVE_KEY }));
    }, { met, flags });
    await changeSave({ ageha: true, minto: true, kumicho: true });
    await page.locator(".vt-tt-pic:enabled").waitFor();
    assert.equal(await displayedArt(page), "title_art_scene_opening.webp");
    await pic.tap();
    assert.equal(await displayedArt(page, "title_art_scene_opening.webp"), "title_art_scene_booth.webp");
    await changeSave({ minto: true, kumicho: true }, { _intro_ageha_unknown: true });
    await page.locator(".vt-tt-pic:disabled").waitFor();
    assert.equal(await displayedArt(page, "title_art_scene_booth.webp"), "title_art_scene_opening.webp");
    await changeSave({ minto: true, salaryman: true }, { _intro_oneesan: true });
    await page.locator(".vt-tt-pic:enabled").waitFor();
    await pic.tap();
    assert.equal(await displayedArt(page, "title_art_scene_opening.webp"), "title_art_scene_rain.webp");
  }, portrait);

  await check("compact-menu-navigation", async page => {
    const cursor = () => page.locator('.vt-tt-item[aria-current="true"]').getAttribute("data-test");
    const move = async (key, name) => {
      await page.keyboard.press(key);
      await page.locator(`[data-test="vt-title-${name}"][aria-current="true"]`).waitFor();
      assert.equal(await cursor(), "vt-title-" + name);
    };
    await move("ArrowRight", "new"); // つづきからは未解放
    await move("ArrowDown", "gallery");
    await move("ArrowRight", "save-transfer");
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
    await move("ArrowDown", "gallery");
    await move("ArrowLeft", "extra");
    await move("ArrowDown", "save-transfer");
    await move("ArrowRight", "config");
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
      const files = await page.evaluate(async () => {
        const { TITLE_SCENES } = await import("./js/core/title-art-unlock.js");
        const { sceneArt } = await import("./js/scenes/title-art.js");
        return TITLE_SCENES.map(scene => sceneArt(scene).file);
      });
      let file = await displayedArt(page);
      const seen = new Set();
      assert.equal(files.length, 13);
      for (let i = 0; i < files.length; i++) {
        if (i) {
          await pic.tap();
          file = await displayedArt(page, file);
        }
        assert(!seen.has(file), `Tap repeated scene ${file}`);
        seen.add(file);
        assert.equal(await config.getAttribute("aria-current"), "true");
        await assertMenuFits(page);
        await page.screenshot({ path: path.join(output, `${label}-${file}.png`), animations: "disabled" });
      }
      assert.deepEqual(seen, new Set(files));
      assert.deepEqual(await storageSnapshot(page), before, "Tapping the art changed saved progress");
    }, options);

    // 既存の個人絵は一台勝負などが参照する。全41枚の登録とデコードも引き続き検査する。
    await check(`character-assets-${label}`, async page => {
      const arts = await page.evaluate(() => __remake.DB.manifest.titleArts);
      assert.equal(arts.length, 41);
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
