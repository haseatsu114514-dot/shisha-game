// 縦専用CGの区間で窓の向きを変える。元の台詞・既読位置と横版のギャラリーを保つ。
// PC（細いポインター）では横長の窓でも縦画面が正（#4501）なので、最初から縦CGが出る。
// 縦画面が止まるのは「横持ち＋粗いポインター」の端末だけ（looks/vertical.js）で、
// この検査はタッチ無しのPC条件でその正を確かめる。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";

const tall = { width: 390, height: 844 };
const wide = { width: 1280, height: 720 };
const sceneId = "ch1_tsumugi_bond_finale";
const cgId = "cg_bond_tsumugi";

await sourceStageSuite("portrait-bond-still", async check => {
  await check("rotate-and-read", async page => {
    const images = [];
    page.on("request", request => {
      if (request.url().endsWith(`/${cgId}.webp`)) images.push(request.url());
    });
    const originalLine = await page.evaluate(async ({ sceneId, cgId }) => {
      const { newGame, config } = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { play } = await import("./js/vn/engine.js");
      const state = newGame();
      state.met.tsumugi = true;
      state.flags._intro_tsumugi = true;
      config.textSpeed = 4;
      (await import("./js/core/ui.js")).clearScreen();
      const lines = DB.dialogues[sceneId].lines;
      const fromLine = lines.findIndex(line => line.cg_id === cgId);
      const hide = lines.findIndex((line, i) => i > fromLine && line.type === "hide_cg");
      // 絵を閉じた後の最初の台詞まで、同じ本編台本を読む。
      window.stillRun = play(sceneId, { fromLine, toLine: hide + 2 });
      return lines.slice(0, fromLine).filter(line => !line.portrait_only).length;
    }, { sceneId, cgId });

    await page.locator(`.vn-cg[data-portrait-cg="${cgId}"]`).waitFor({ state: "attached" });
    await page.locator(".vn-next.show").waitFor();
    assert.equal(await page.locator(".vn-cg.show").count(), 0);
    // PCでは横長の窓でも縦画面が動き、縦CGが最初から出る（#4501）。
    const still = page.locator(".vt-cg.tall:not([hidden])");
    await still.waitFor();
    assert((await still.getAttribute("data-url")).endsWith(`/portrait/${cgId}.webp`));
    assert(images.length > 0 && images.every(url => url.endsWith(`/portrait/${cgId}.webp`)));

    await page.setViewportSize(tall);
    await still.waitFor();
    assert((await still.getAttribute("data-url")).endsWith(`/portrait/${cgId}.webp`));
    await page.setViewportSize(wide);
    await still.waitFor();
    assert.equal(await page.locator(".vn-cg.show").count(), 0);

    await page.setViewportSize(tall);
    await still.waitFor();
    const advance = page.locator('[data-test="vt-a"]');
    const activeStill = page.locator(`.vn-cg[data-portrait-cg="${cgId}"]`);
    for (let pageIndex = 0; pageIndex < 8 && await activeStill.count(); pageIndex++) {
      await page.locator(".vn-next.show").waitFor();
      await advance.click();
    }
    await activeStill.waitFor({ state: "detached" });
    await still.waitFor({ state: "hidden" });
    const conversation = page.locator("#vn.active");
    for (let pageIndex = 0; pageIndex < 4 && await conversation.count(); pageIndex++) {
      await page.locator(".vn-next.show").waitFor();
      await advance.click();
    }
    await conversation.waitFor({ state: "detached" });
    await page.evaluate(() => window.stillRun);
    const { seen, gallery } = await page.evaluate(() => ({
      seen: JSON.parse(localStorage.getItem("suien_remake_seen_dialogue_lines") || "[]").map(JSON.parse),
      gallery: JSON.parse(localStorage.getItem("suien_remake_gallery") || "[]"),
    }));
    assert.deepEqual(seen.filter(([id]) => id === sceneId).map(([, , i]) => i),
      [originalLine, originalLine + 1, originalLine + 2]);
    assert(!gallery.includes(cgId));
    assert(images.length > 0 && images.every(url => url.endsWith(`/portrait/${cgId}.webp`)));
  }, { viewport: wide, reducedMotion: "reduce", pageEntry: `${baseURL}?look=vertical` });
});

// #4468（2026-12-09 オーナー「締めくくりスチルをつないで」）: ひより・ましろ・ヌールの締めくくりスチルを、各人の締めくくり場面に
// 縦専用（portrait_only）の show_cg / hide_cg でつなぎ、縦登録（PORTRAIT_STILLS）した。
// 出す位置は試作 remake/previews/portrait-stage/stills.mjs（&set=bond）の at の行から。ヌールは分岐の条件より前で閉じる（分岐へ持ち込まない）。
{
  const fs = await import("node:fs");
  const { PORTRAIT_STILLS, portraitStillUrl } = await import("../../js/looks/vertical/stills.js");
  const read = url => JSON.parse(fs.readFileSync(new URL(url, import.meta.url), "utf8"));
  const findScene = (data, id) => {
    let found = null;
    const walk = node => {
      if (found) return;
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      if (node.dialogue_id === id) { found = node; return; }
      Object.values(node).forEach(walk);
    };
    walk(data);
    return found;
  };
  const cases = [
    { file: "hiyori", scene: "hiyori_bond_finale", cg: "cg_bond_hiyori", at: "休演の日。儚くする元気もない日に", until: "だから、そこで判定しないでってば" },
    { file: "ch3_mashiro", scene: "ch3_mashiro_bond_finale", cg: "cg_bond_mashiro", at: "はじめくんの煙は、力を抜いた時が", until: "また違う一割を見つけてほしいの" },
    { file: "ch4_desert", scene: "ch4_noor_bond_finale", cg: "cg_bond_noor", at: "毎回、思い出しますよ", until: "毎回、思い出しますよ" },
    // #4622（2026-12-11 オーナー「今の絵をそのままつなぐ」）: 残りのアダム・太陽。アダムは濃い／軽いの分岐が戻った後の行から
    { file: "ch1_bonds", scene: "ch1_adam_bond_finale", cg: "cg_bond_adam", at: "俺は奥から、お前は隣から", until: "礼には及ばぬ。……ただし、十二頁は" },
    { file: "taiyo_bond", scene: "ch5_taiyo_bond_finale", cg: "cg_bond_taiyo", at: "はい。椅子は、ちゃんと回しておきます", until: "回廊の奥から、ばらばらの手拍子が返ってきた" },
  ];
  for (const { file, scene, cg, at, until } of cases) {
    const data = findScene(read(`../../../data/dialogue/${file}.json`), scene);
    assert(data, `${scene}: scene exists`);
    const lines = data.lines;
    const showAt = lines.findIndex(line => line.type === "show_cg" && line.cg_id === cg);
    const hideAt = lines.findIndex((line, i) => i > showAt && line.type === "hide_cg");
    const firstLine = lines.findIndex(line => typeof line.text === "string" && line.text.includes(at));
    const lastLine = lines.findIndex(line => typeof line.text === "string" && line.text.includes(until));
    assert(showAt >= 0 && showAt + 1 === firstLine, `${cg}: shown right before 「${at}」`);
    assert(hideAt === lastLine + 1, `${cg}: hidden right after 「${until}」`);
    assert.equal(lines[showAt].portrait_only, true, `${cg}: portrait-only show_cg`);
    assert.equal(lines[hideAt].portrait_only, true, `${cg}: portrait-only hide_cg`);
    assert(!lines.slice(showAt, hideAt).some(line => line.type === "condition"), `${cg}: still does not run into a branch condition`);
    assert(PORTRAIT_STILLS.has(cg), `${cg}: registered in PORTRAIT_STILLS`);
    assert.match(portraitStillUrl(cg) || "", new RegExp(`cgs/portrait/${cg}\\.webp$`), `${cg}: portrait image is available`);
    assert(fs.existsSync(new URL(`../../img/cgs/portrait/${cg}.webp`, import.meta.url)), `${cg}: portrait file exists`);
  }
  console.log("OK: bond finale stills for Hiyori, Mashiro, Noor, Adam and Taiyo are wired and registered (#4468, #4622)");
}
