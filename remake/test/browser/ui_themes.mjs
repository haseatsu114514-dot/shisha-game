import assert from "node:assert/strict";
import { sourceStageSuite, baseURL, storageSnapshot, assertFits } from "./support.mjs";

async function commandGeometry(page) {
  return page.evaluate(()=>{
    const stage=document.querySelector("#stage").getBoundingClientRect(), scale=stage.width/1280;
    const controls=document.querySelector(".vn-controls"), buttons=[...controls.querySelectorAll(".vn-ctl")];
    const labels=buttons.map(button=>{const r=document.createRange();r.selectNodeContents(button);return r.getBoundingClientRect();});
    return [controls.getBoundingClientRect(),...buttons.map(b=>b.getBoundingClientRect()),...labels]
      .flatMap(r=>[(r.left-stage.left)/scale,(r.top-stage.top)/scale,r.width/scale,r.height/scale]);
  });
}
function fixedCommands(actual,expected,state) {
  assert.equal(actual.length,expected.length);
  assert(actual.every((value,i)=>Math.abs(value-expected[i])<.1),`command cells and labels must not move for ${state}`);
}

// 操作札に設けた小さな隙間の下が、透明な余白ではなく原画の上辺かを確認する。
async function paintedAttachment(page) {
  return page.evaluate(async()=>{
    const box=document.querySelector('.vn-box'), r=box.getBoundingClientRect(), scale=document.querySelector("#stage").getBoundingClientRect().width/1280;
    const style=getComputedStyle(box,'::before');
    const src=/url\(["']?([^"')]+)["']?\)/.exec(style.backgroundImage)[1];
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=Math.ceil(parseFloat(style.width));canvas.height=Math.ceil(parseFloat(style.height));
    const context=canvas.getContext('2d');context.drawImage(img,0,0,canvas.width,canvas.height);
    return ['.vn-name','.vn-controls'].map(selector=>{
      const tab=document.querySelector(selector).getBoundingClientRect();
      const gap=selector==='.vn-name'?4:12;
      const y=Math.round((tab.bottom-r.top)/scale-parseFloat(style.top)+gap);
      const start=Math.ceil((tab.left-r.left)/scale-parseFloat(style.left)+20);
      const end=Math.floor((tab.right-r.left)/scale-parseFloat(style.left)-20);
      let painted=0,total=0;
      for(let x=start;x<end;x+=8){total++;if(y>=0&&y<canvas.height&&context.getImageData(x,y,1,1).data[3]>=128)painted++;}
      return painted/total;
    });
  });
}

const themes = ["smoke", "smoke-purple", "cut-paper", "amber", "tissue", "classic", "paper"];
await sourceStageSuite("ui-themes-preview", async check => {
  await check("wide-two-choices-conventional-center", async page => {
    await page.selectOption("#preview-scene", "choices");
    await page.locator(".vn-next.show").waitFor();
    await page.waitForTimeout(350);
    await page.locator(".vn-text").click();
    await page.locator('[data-test="choice-0"]').waitFor();
    // 会話プレビューは fitStage を使わないため、ゲーム本編のワイドステージ幅を与える。
    await page.evaluate(() => {
      const stage = document.querySelector("#stage");
      stage.dataset.wide = "";
      stage.style.setProperty("--stage-w", "1600px");
    });
    await page.waitForTimeout(400);
    const geometry = await page.evaluate(() => {
      const box = selector => document.querySelector(selector)?.getBoundingClientRect();
      const stage = box("#stage"), vn = box("#vn"), choice = box(".vn-choice"), controls = box(".vn-controls");
      const choices = document.querySelector(".vn-choices");
      return { wide: document.querySelector("#stage").hasAttribute("data-wide"), shown: choices.classList.contains("show"),
        visibility: getComputedStyle(choices).visibility, opacity: getComputedStyle(choices).opacity,
        portraitCenter: (vn.left + vn.right) / 2,
        choiceLeft: choice?.left, choiceRight: choice?.right, choiceBottom: choice?.bottom,
        choiceCenter: choice ? (choice.left + choice.right) / 2 : null,
        stageCenter: stage ? (stage.left + stage.right) / 2 : null,
        controlsTop: controls?.top, stageRight: stage?.right };
    });
    assert(geometry.wide, JSON.stringify(geometry));
    assert(geometry.shown && geometry.visibility === "visible" && geometry.opacity === "1", JSON.stringify(geometry));
    // ワイド時も2択は従来どおり中央（オーナー決定 2026-11-09）。右寄せにしない。
    assert(Math.abs(geometry.choiceCenter - geometry.stageCenter) <= 2, JSON.stringify(geometry));
    assert(geometry.choiceRight <= geometry.stageRight + 1, JSON.stringify(geometry));
    assert(geometry.choiceBottom <= geometry.controlsTop - 4, JSON.stringify(geometry));
  }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await check("wide-dialogue-frame-conventional-width", async page => {
    await page.selectOption("#preview-scene", "hiyori");
    await page.locator(".vn-next.show").waitFor();
    await page.waitForTimeout(350);
    const measure = () => page.evaluate(() => {
      const stage = document.querySelector("#stage").getBoundingClientRect();
      const box = document.querySelector(".vn-box").getBoundingClientRect();
      const controls = document.querySelector(".vn-controls").getBoundingClientRect();
      const units = stage.width / (document.querySelector("#stage").hasAttribute("data-wide") ? 1600 : 1280);
      return { width: box.width / units, center: (box.left + box.right) / 2, stageCenter: (stage.left + stage.right) / 2,
        controlsRight: controls.right, stageRight: stage.right };
    });
    const normal = await measure();
    // 会話プレビューは fitStage を使わないため、ゲーム本編のワイドステージ幅を与える。
    await page.evaluate(() => {
      const stage = document.querySelector("#stage");
      stage.dataset.wide = "";
      stage.style.setProperty("--stage-w", "1600px");
    });
    await page.waitForTimeout(400);
    const wide = await measure();
    // #3035・案1: ワイド時も会話枠は従来幅のまま（#3007 のワイド専用拡大は廃止）。操作札の位置も従来どおり。
    assert(Math.abs(wide.width - normal.width) <= 2, JSON.stringify({ normal, wide }));
    assert(Math.abs(wide.center - wide.stageCenter) <= 2, JSON.stringify({ normal, wide }));
    assert(Math.abs(wide.controlsRight - normal.controlsRight) <= 2, JSON.stringify({ normal, wide }));
  });
  for (const viewport of [{ width:1280, height:768 }, { width:844, height:438 }]) {
    await check(`${viewport.width}`, async page => {
      await page.locator(".vn-next.show").waitFor();
      const saved = await storageSnapshot(page);
      const layouts = [], colors = [], frames = [];
      await page.click("#preview-kit");
      for (const id of themes) {
        await page.selectOption("#preview-theme", id);
        await page.selectOption("#preview-scene","hiyori");
        await page.locator(".vn-next.show").waitFor();
        await page.waitForTimeout(200); // 既存ボタンの色のtransitionを待つ。
        assert.equal(await page.locator("html").getAttribute("data-ui-theme"), id);
        await assertFits(page,".vn-text, .vn-controls, .ui-sample-panel, .ui-sample-actions .btn");
        const painted = await page.evaluate(() => {
          const box = document.querySelector(".vn-box"), text = document.querySelector(".vn-text"), ctl = document.querySelector(".vn-controls");
          const rect = el => { const r=el.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]; };
          const card=document.querySelector(".ui-sample-panel"), style=getComputedStyle(card);
          return { layout:[...rect(text),...rect(box),...rect(ctl)], color:style.backgroundColor,
            frame:getComputedStyle(box,"::before").backgroundImage,
            heights:[...document.querySelectorAll(".vn-ctl")].map(b=>parseFloat(getComputedStyle(b).minHeight)) };
        });
        assert(painted.heights.every(h=>h>=44));
        const fixedHeader=await commandGeometry(page);
        layouts.push(painted.layout); colors.push(painted.color); frames.push(painted.frame);
        await page.selectOption("#preview-scene","twolines");
        await page.locator(".vn-next.show").waitFor();
        fixedCommands(await commandGeometry(page),fixedHeader,id+" two lines");
        const attached=await paintedAttachment(page);
        assert(attached.every(coverage=>coverage>=.75),`the painted surface must begin within 4px below names and 12px below controls: ${id} ${attached}`);
        const twoLines = await page.locator(".vn-text").evaluate(el => {
          const range = document.createRange(); range.selectNodeContents(el);
          const rows = [...range.getClientRects()].filter(r=>r.width>0);
          const tops = [...new Set(rows.map(r=>Math.round(r.top)))];
          const controls = document.querySelector(".vn-controls").getBoundingClientRect();
          const text = el.getBoundingClientRect();
          const box = el.closest(".vn-box").getBoundingClientRect();
          const next = document.querySelector(".vn-next").getBoundingClientRect();
          const nameEl = document.querySelector(".vn-name");
          const name = nameEl.getBoundingClientRect();
          const nameRange = document.createRange(); nameRange.selectNodeContents(nameEl);
          const nameGlyph = nameRange.getBoundingClientRect();
          const scale = document.querySelector("#stage").getBoundingClientRect().width / 1280;
          const overlaps = (a,b) => a.right>b.left && a.left<b.right && a.bottom>b.top && a.top<b.bottom;
          return { count:tops.length, contained:rows.every(r=>r.bottom<=text.bottom+1 && r.left>=text.left-1 && r.right<=text.right+1),
            footerClear:next.bottom<=box.bottom-15*scale,
            nameCentered:Math.abs((nameGlyph.left+nameGlyph.right)/2-(name.left+name.right)/2)<=2*scale,
            nameOnEdge:name.top<box.top-12*scale && name.bottom>=box.top+8*scale-0.1 && name.bottom<=text.top-12*scale,
            clear:!overlaps(next,controls) && !overlaps(name,controls) && rows.every(r=>!overlaps(r,next) && !overlaps(r,name)),
            headerAttached:controls.top<box.top-12*scale && controls.bottom>=box.top-3*scale && controls.bottom<=text.top-12*scale && controls.left>box.left+box.width/2,
            // 紙の44px操作領域は本文ボックスの上端に約2px掛かり、右端は承認済みの24px内側。文字行との非重複は clear / overlap で別に検査する。
            headerInside:controls.top>=box.top-1*scale && controls.bottom<=text.top+3*scale && controls.left>box.left+box.width/2 && controls.right<=box.right-24*scale,
            rightGap:(controls.right-box.right)/scale,
            sceneOpen:box.height/scale<=192 && (box.top-document.querySelector("#stage").getBoundingClientRect().top)/scale>=500,
            headerOffset:((name.top+name.height/2)-(controls.top+controls.height/2))/scale,
            typeSizes:[parseFloat(getComputedStyle(el).fontSize),...Array.from(document.querySelectorAll(".vn-ctl"),button=>parseFloat(getComputedStyle(button).fontSize))],
            typeRatios:[parseFloat(getComputedStyle(nameEl).fontSize)/parseFloat(getComputedStyle(el).fontSize),parseFloat(getComputedStyle(document.querySelector(".vn-ctl")).fontSize)/parseFloat(getComputedStyle(el).fontSize)],
            margins:[(text.left-box.left)/scale,(box.right-text.right)/scale],
            overlap:rows.some(r=>r.right>controls.left && r.left<controls.right && r.bottom>controls.top && r.top<controls.bottom) };
        });
        assert.equal(twoLines.count,2,"two full lines render in every theme");
        assert(twoLines.nameCentered,"speaker text is centered in its own tab");
        assert(twoLines.nameOnEdge,"name tab protrudes above and overlaps the body edge");
        assert(twoLines.sceneOpen,"dialogue leaves the central scene open above the lower quarter");
        assert(twoLines.contained,"both lines fit inside the text area");
        assert(!twoLines.overlap,"controls do not cover either text line");
        assert(twoLines.clear,"name, next indicator, toolbar and actual text glyphs remain separate");
        assert(twoLines.footerClear,"next indicator leaves a clear margin above the visible paper/footer edge, including its 2px bob");
        // 紙とラベンダーは、操作札を窓の中（外枠と本文の上の罫線のあいだの帯）の右側に置く（DUI18）。
        if(id==="paper"){
          assert(twoLines.headerInside,"paper controls sit inside the window header strip, right of center, above the body text");
        }else{
          assert(twoLines.headerAttached,"toolbar shares the frame header on the right and clears the body text");
          assert(Math.abs(twoLines.headerOffset-(id.startsWith("smoke")?8:16))<=.5,"controls leave the intended space above the main window");
          assert(twoLines.rightGap<=-32,"toolbar stays inside the frame header");
        }
        assert(twoLines.typeRatios[0]>=.7 && twoLines.typeRatios[0]<=.9,"name text stays subordinate to the dialogue");
        // #3100 / #3103: 本文28px、紙の操作文字22px、他テーマ19px（比率の緩和でなく承認寸法を固定）。
        assert.deepEqual(twoLines.typeSizes,[28,...Array(4).fill(id==="paper"?22:19)],"dialogue and every command retain the approved font sizes");
        assert(twoLines.margins[0]>=95.9 && twoLines.margins[1]>=95.9,"reserve space for visible folds and smoke, beyond glyph bounds");
        await page.selectOption("#preview-scene","narration");
        await page.locator(".vn-box.narration").waitFor();
        assert.equal(await page.locator(".vn-name").evaluate(el=>getComputedStyle(el).display),"none");
        fixedCommands(await commandGeometry(page),fixedHeader,id+" narration");
        if(id==="cut-paper") assert((await page.locator(".vn-box").evaluate(el=>getComputedStyle(el,"::before").backgroundImage)).includes("vn-calm/paper.webp"),"speech and narration share one unlabelled soft panel");
        await page.locator(".vn-next.show").waitFor();
        await page.waitForTimeout(350);
        await page.locator(".vn-text").click();
        await page.locator(".vn-box.thought").waitFor();
        await page.locator(".vn-next.show").waitFor();
        fixedCommands(await commandGeometry(page),fixedHeader,id+" thought");
        await page.selectOption("#preview-scene","hiyori");
        await page.locator(".vn-next.show").waitFor();
        await page.locator('[data-test="vn-auto"]').click();
        fixedCommands(await commandGeometry(page),fixedHeader,id+" AUTO on (including label centering)");
        await page.locator('[data-test="vn-auto"]').click();
        fixedCommands(await commandGeometry(page),fixedHeader,id+" AUTO off");
        await page.waitForTimeout(350);
        await page.locator(".vn-text").click();
        await page.locator(".vn-box.has-inner .vn-inner:not([hidden])").waitFor();
        await page.locator(".vn-next.show").waitFor();
        const innerFits = await page.evaluate(() => {
          const glyphs = selector => {
            const range=document.createRange(); range.selectNodeContents(document.querySelector(selector));
            return [...range.getClientRects()].filter(r=>r.width>0);
          };
          const rows = [...glyphs(".vn-text"),...glyphs(".vn-inner")];
          const box = document.querySelector(".vn-box").getBoundingClientRect();
          const next = document.querySelector(".vn-next").getBoundingClientRect();
          const controls = document.querySelector(".vn-controls").getBoundingClientRect();
          const overlaps=(a,b)=>a.right>b.left && a.left<b.right && a.bottom>b.top && a.top<b.bottom;
          return rows.every(r=>r.bottom<box.bottom-12 && r.left>=box.left && r.right<=box.right && !overlaps(r,next) && !overlaps(r,controls));
        });
        assert(innerFits,"main and inner voice glyphs stay inside the frame and clear of controls/next");
        fixedCommands(await commandGeometry(page),fixedHeader,id+" inner voice");
      }
      assert.equal(new Set(colors).size,themes.length,"every theme must actually repaint common panels");
      assert.equal(new Set(frames).size,themes.length,"each selected frame/colorway loads its corresponding artwork");
      for(let i=0;i<layouts.length;i++) assert.deepEqual(layouts[i].slice(4,8),layouts[i<2?0:2].slice(4,8),"smoke variants share the wider body; optical text offsets do not change the body geometry");
      assert.deepEqual(await storageSnapshot(page),saved,"preview never persists preferences or games");
      await page.selectOption("#preview-theme","smoke");
      await page.locator(".vn-next.show").waitFor();
      const paddedNameFits = await page.evaluate(async () => {
        const name=document.querySelector(".vn-name");
        const original=name.textContent, originalFont=name.style.fontSize;
        name.textContent="SHISHA-9000";
        name.style.fontSize='var(--vn-name-fit-size,48px)';
        const {createNameFit}=await import("./js/vn/name-fit.js");
        const fit=createNameFit(name); fit.fit();
        const range=document.createRange(); range.selectNodeContents(name);
        const text=range.getBoundingClientRect(), box=name.getBoundingClientRect(), style=getComputedStyle(name);
        const scale=box.width/name.offsetWidth;
        const fits=text.left>=box.left+parseFloat(style.paddingLeft)*scale-.5 && text.right<=box.right-parseFloat(style.paddingRight)*scale+.5;
        fit.dispose(); name.textContent=original; name.style.fontSize=originalFont;
        return fits;
      });
      assert(paddedNameFits,"long names respect the padding inside a nameplate");
      await page.click("#preview-light");
      assert.equal(await page.locator(".vn-light-overlay").evaluate(el=>getComputedStyle(el).display),"block");
      assert.equal(await page.locator(".vn-light-overlay").evaluate(el=>getComputedStyle(el).pointerEvents),"none");
      await page.emulateMedia({reducedMotion:"reduce"});
      assert.equal(await page.locator(".vn-light-overlay").evaluate(el=>getComputedStyle(el).display),"none");
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.click("#preview-light");
      assert.deepEqual(await storageSnapshot(page),saved,"light prototype does not persist settings");
      await page.click("#preview-kit");
      const choiceHeader=await commandGeometry(page);
      await page.selectOption("#preview-scene","choices");
      await page.locator(".vn-next.show").waitFor();
      await page.waitForTimeout(350);
      await page.locator(".vn-text").click();
      await page.locator('[data-test="choice-0"]').waitFor();
      fixedCommands(await commandGeometry(page),choiceHeader,"choices");
      assert(await page.locator(".vn-choices").evaluate(el => el.getBoundingClientRect().bottom <= document.querySelector(".vn-controls").getBoundingClientRect().top - 4),"choices leave a gap above toolbar");
      await page.locator('[data-test="choice-0"]').click();
      await page.locator(".vn-next.show").waitFor();
      await page.locator(".vn-text").click();
      await page.waitForFunction(()=>document.querySelector("#preview-status").textContent.includes("会話終了"));
    },{viewport});
  }
  await check("font-and-background-preview",async page=>{
    await page.locator('.vn-next.show').waitFor();
    const saved=await storageSnapshot(page);
    let release, requested;
    const gate=new Promise(resolve=>{release=resolve;});
    const started=new Promise(resolve=>{requested=resolve;});
    // 本文のゴシックが届くまで、仮の書体でページ分けや文字送りを始めない。
    await page.route('**/NotoSansJP-Core.woff2*',async route=>{requested();await gate;await route.continue();});
    try {
      await page.reload({waitUntil:"domcontentloaded"});
      await Promise.race([started,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Reading font was not preloaded")),3000))]);
      assert.equal(await page.locator('.vn-text').count(),0,'a loading scene does not reveal dialogue in a temporary fallback font');
      assert.equal(await page.locator('.vn-next.show').count(),0,'a loading scene must not retain the old next indicator');
    } finally { release(); }
    await page.locator('.vn-next.show').waitFor();
    await page.selectOption('#preview-theme','cut-paper');
    await page.locator('.vn-next.show').waitFor();
    assert.match(await page.locator('.vn-text').evaluate(node=>getComputedStyle(node).fontFamily), /Suien Gothic/);
    assert(await page.evaluate(()=>document.fonts.check('500 28px "Suien Gothic"','今日はここで')));
    for(const [background,asset] of [['tonari','bg_tonari_inside_day'],['street','bg_street_night'],['eden','bg_eden_shop']]) {
      await page.selectOption('#preview-background',background);
      await page.locator('.vn-next.show').waitFor();
      assert(await page.locator('#bg .bg-img.show').evaluate((node,id)=>getComputedStyle(node).backgroundImage.includes(id),asset));
      await assertFits(page,'.vn-box,.vn-controls');
    }
    assert.deepEqual(await storageSnapshot(page),saved,'font and background previews do not modify saves/config');
  });
},{entry:new URL("conversation-preview.html?theme=smoke",baseURL).href,readySelector:".vn-box"});

await sourceStageSuite("ui-themes-config",async check=>{
  await check("persist-and-revert",async page=>{
    const key="suien_remake_save";
    await page.evaluate(async()=>{
      const core=await import("./js/core/state.js");
      localStorage.setItem(core.SAVE_KEY,JSON.stringify(core.newState()));
    });
    const saved=await page.evaluate(key=>localStorage.getItem(key),key);
    await page.locator('[data-test="title-config"]').click();
    // #4821: UIデザインの選択は廃止し、既定（紙とラベンダー）の一種類に固定する。
    assert.equal(await page.locator('[data-test="ui-theme-select"]').count(),0,"settings no longer offer a UI design choice");
    assert.equal(await page.locator("html").getAttribute("data-ui-theme"),"paper");
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved,"opening settings must not rewrite a game save");
    await page.evaluate(()=>localStorage.setItem("suien_remake_config",JSON.stringify({uiTheme:"smoke-purple"})));
    await page.reload();
    await page.locator('[data-test="title-config"]').waitFor();
    assert.equal(await page.locator("html").getAttribute("data-ui-theme"),"paper","an old saved theme is ignored and the fixed default is used");
    await page.evaluate(()=>localStorage.setItem("suien_remake_config",JSON.stringify({uiTheme:"unknown-old-skin"})));
    await page.reload();
    await page.locator('[data-test="title-config"]').waitFor();
    assert.equal(await page.locator("html").getAttribute("data-ui-theme"),"paper","unknown skin safely uses the default");
  });
  for (const [label, options, touch] of [
    ["ingame-config-pc", { viewport: { width: 1280, height: 720 } }, false],
    ["ingame-config-touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, true],
  ]) {
    await check(label, async page => {
      const press = async sel => {
        const loc = page.locator(sel);
        if (touch) await loc.tap(); else await loc.click();
      };
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js");
        const s = core.newGame();
        Object.assign(s, { chapter: 1, phase: "daily", day: 6, slot: 0, money: 34567, stamina: 88, seed: 1234, weatherSeed: 4 });
        Object.assign(s.met, { sumi: true, tsumugi: true });
        Object.assign(s.flags, {
          _morning_6: true, _errand_scout_done: true,
          _delivery_adam_done: true, _delivery_minto_done: true, _delivery_report_done: true,
          _c_station_registered: true, _lime_tut: 1, _lime_opened: true,
          _intro_hajime: true, _intro_sumi: true,
          _ev_first_practice: true, _ev_midcheck: true, _ev_salaryman: true,
          _ev_day5: true, _ev_meet_rivals: true, _qa_marker: "keep-progress",
        });
        Object.assign(core.config, { textSpeed: 2, voiceBlip: true, uiTheme: "classic" });
        core.saveConfig();
        core.save();
        (await import("./js/scenes/title.js")).showTitle();
      });
      await press('[data-test="title-continue"]');

      if (await page.locator('[data-test="confirm-load"]').count()) await press('[data-test="confirm-load"]');
      // DAY6の再開時に固定会話が先に入ることがある。読み飛ばしてから地図のMENUを試す。
      await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = true; });
      for (let i = 0; i < 60 && !(await page.locator("#screen .map:not(.done)").isVisible()); i++) {
        const choice = page.locator("#vn.active .vn-choices button").first();
        // turbo は出た選択肢を 10ms 後に自分で選ぶ（vn/engine.js）。先に選ばれて押す前に消えたら、そのまま次の行へ進む
        if (await choice.isVisible().catch(() => false)) await choice.click({ timeout: 2000 }).catch(() => {}); else await page.waitForTimeout(500);
      }
      await page.locator("#screen .map:not(.done)").waitFor({ timeout: 30000 });
      await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = false; });
      const savedBefore = await page.evaluate(() => localStorage.getItem("suien_remake_save"));
      await press('[data-test="hud-menu"]');
      await assertFits(page, '.dmenu .dm-sys');
      await press('[data-test="menu-config"]');
      await page.locator("#modal.show .cfg").waitFor();
      await press('[data-test="cfg-text-speed"] button[value="1"]');
      assert.equal(await page.locator('[data-test="cfg-voice-blip"]').count(), 0, "voice blip can no longer be turned off (#4821)");
      assert.equal(await page.locator('[data-test="ui-theme-select"]').count(), 0, "UI design is fixed (#4821)");
      const menuCfg = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_config")));
      assert.equal(menuCfg.textSpeed, 1);
      assert.equal(menuCfg.voiceBlip, true);
      assert.equal(await page.locator("html").getAttribute("data-ui-theme"), "paper");
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), savedBefore, "MENU config must not overwrite save");
      await press('[data-test="cfg-close"]');
      // 設定を閉じると MENU へ戻る（#4871）。MENU も閉じる
      await press('[data-test="menu-close"]');
      await page.locator("#modal.show").waitFor({ state: "hidden" });

      await page.evaluate(async () => {
        const { play, vnTest, backlog } = await import("./js/vn/engine.js");
        vnTest.turbo = false;
        backlog().length = 0;
        window.__cfgVnDone = false;
        window.__cfgVnPromise = play({
          dialogue_id: "qa_ingame_config_vn",
          lines: [
            { speaker: "sumi", face: "normal", text: "会話の途中でも、読みやすさの設定を開いて文字の速さを変えられるよ。" },
            { speaker: "sumi", face: "smile", text: "次の行もそのまま続けて読める。" },
            { type: "set_flag", flag: "_qa_ingame_cfg_done", value: true },
          ],
        }, { bg: "res://assets/backgrounds/bg_tonari_inside.png" }).then(() => { window.__cfgVnDone = true; });
      });
      await page.locator("#vn.active .vn-box").waitFor();
      await page.waitForFunction(() => (document.querySelector(".vn-text")?.textContent?.length || 0) > 0);
      await assertFits(page, ".vn-controls, .vn-controls .vn-ctl");
      await press('[data-test="vn-auto"]');
      assert.equal(await page.locator('[data-test="vn-auto"]').getAttribute("aria-pressed"), "true");
      await press('[data-test="vn-config"]');
      await page.locator("#modal.show .cfg").waitFor();
      await page.waitForTimeout(250);
      assert.equal(await page.evaluate(() => window.__cfgVnDone), false, "AUTO must pause while config modal is open");
      assert.equal(await page.locator('[data-test="cfg-text-speed"] button[value="4"]').count(), 0, "instant text speed is no longer offered (#4821)");
      await press('[data-test="cfg-text-speed"] button[value="3"]');
      const vnCfg = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_config")));
      assert.equal(vnCfg.textSpeed, 3);
      assert.equal(await page.locator("html").getAttribute("data-ui-theme"), "paper");
      await press('[data-test="cfg-close"]');
      await page.locator("#modal.show").waitFor({ state: "hidden" });
      // 「瞬間」が無いので、行の送り完了はモーダルを閉じてから待つ（開いている間は送りが止まる）。
      await page.locator(".vn-next.show").waitFor();
      assert.equal(await page.locator('[data-test="vn-auto"]').getAttribute("aria-pressed"), "true", "AUTO state is preserved across config modal");
      await press('[data-test="vn-auto"]');
      assert.equal(await page.locator('[data-test="vn-auto"]').getAttribute("aria-pressed"), "false");
      await page.waitForTimeout(350);
      // #1846: フォーカス中のAUTOボタンではEnterがボタン操作になる。会話送りの前にフォーカスを外す。
      if (!touch) await page.locator('[data-test="vn-auto"]').evaluate(button => button.blur());
      if (touch) await page.locator(".vn-box").tap(); else await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent?.includes("次の行もそのまま続けて読める。"));
      await page.locator(".vn-next.show").waitFor();
      if (touch) await page.locator(".vn-box").tap(); else await page.keyboard.press("Enter");
      await page.waitForFunction(() => window.__cfgVnDone);
      const afterVn = await page.evaluate(async () => {
        const { state } = await import("./js/core/state.js");
        const { backlog } = await import("./js/vn/engine.js");
        return { flag: state.flags._qa_ingame_cfg_done, marker: state.flags._qa_marker, logCount: backlog().length };
      });
      assert.deepEqual(afterVn, { flag: true, marker: "keep-progress", logCount: 2 });
    }, options);
  }
});
