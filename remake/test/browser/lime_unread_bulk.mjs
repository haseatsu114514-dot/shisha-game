// 未読の一括表示（オーナー指摘 2026-12-13）: LIME を開いた時点で既に届いていた未読は、
// リアルタイム受信のように打ち込み演出つきで1件ずつ流さず、開いた瞬間にまとめて出す。
// 場面の中で届く物語分（story）は従来どおり1件ずつ流れることもあわせて確認する。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";

const control = (page, test) => page.locator(`[data-test="${test}"]`);

// 吹き出しと打ち込み演出（…）の出現をページ内で時刻つきに記録する。開く前に設置すること。
const OBSERVER = () => {
  window.QA.seen = { typing: 0, bubbles: [] };
  const counted = new WeakSet();
  const watch = (node) => {
    if (!(node instanceof Element)) return;
    const rows = node.matches?.(".lime-row") ? [node] : [...node.querySelectorAll?.(".lime-row") ?? []];
    for (const row of rows) {
      if (counted.has(row)) continue;
      counted.add(row);
      if (row.classList.contains("typing")) window.QA.seen.typing++;
      else if (row.querySelector(".lime-bubble")) {
        window.QA.seen.bubbles.push({ text: row.querySelector(".lime-bubble").textContent.trim(),
          past: row.classList.contains("past"), t: performance.now() - window.QA.start });
      }
    }
  };
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) watch(node);
  }).observe(document.body, { childList: true, subtree: true });
};

await sourceStageSuite("lime-unread-bulk", async check => {
  await check("portrait-list-reply-without-hidden-phone", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { showScreen } = await import("./js/core/ui.js");
      const { openLime } = await import("./js/daily/phone.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0 });
      Object.assign(s.flags, { _intro_minto: true, known_name_minto: true });
      s.met.minto = true;
      s.contacts.push("minto");
      s.affinity.minto = 10;
      const msg = structuredClone(DB.lime.find(m => m.id === "lime_minto_day5"));
      s.inbox = [{ id: msg.id, day: 5, chapter: 1, msg, read: false, done: false, replyState: "waiting", log: [] }];
      showScreen("map");
      window.limeRun = openLime();
    });
    const shell = page.locator("#modal.show > .phone-overlay");
    const noHiddenPhone = async () => {
      assert.equal(await shell.evaluate(node => node.childElementCount), 0, "裏に端末やトークを作らない");
      assert.equal(await page.locator("#stage").evaluate(node => node.getClientRects().length), 0);
    };
    const tap = id => control(page, `sheet-${id}`).tap();
    await control(page, "sheet-lime-chat-minto").locator(".s-lcr-dot").waitFor();
    await noHiddenPhone();
    await tap("lime-chat-minto");
    const first = control(page, "sheet-reply-0");
    await first.waitFor();
    assert(await page.locator(".s-lime-row.s-peer.s-past").count() > 0, "届いていた分を一括で開く");
    await noHiddenPhone();
    const sent = await first.innerText();
    await first.tap();
    await control(page, "sheet-phone-next").waitFor();
    assert.equal(await page.locator(".s-lime-row.s-me .s-lime-bubble").innerText(), sent);
    await noHiddenPhone();
    await tap("phone-next");
    await control(page, "sheet-lime-chat-minto").waitFor();
    assert.equal(await page.locator(".s-lcr-dot").count(), 0);
    await tap("lime-chat-minto");
    await control(page, "sheet-phone-next").waitFor();
    assert.equal(await page.locator(".s-lime-row.s-me .s-lime-bubble").count(), 1, "開き直しても送った返事は1通");
    await tap("lime-back");
    await tap("phone-close");
    await page.evaluate(() => window.limeRun);
    assert.equal(await shell.count(), 0);
    assert.deepEqual(await page.evaluate(() => {
      const item = window.__remake.state.inbox[0];
      return [item.read, item.done, item.log.filter(entry => entry.me).length];
    }), [true, true, 1]);
  }, {
    pageReadySelector: '[data-test="vt-title-new"]',
    pageEntry: baseURL + (baseURL.includes("?") ? "&" : "?") + "look=vertical&verticalOnly=1",
    viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });

  await check("backlog-shows-all-at-once-390x844", async page => {
    page.setDefaultTimeout(30000);
    await page.evaluate(async (observer) => {
      window.QA = { core: await import("./js/core/state.js"), phone: await import("./js/daily/phone.js"),
        ui: await import("./js/core/ui.js") };
      const s = QA.core.newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 30000, stamina: 100 });
      Object.assign(s.flags, { _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true });
      s.met.minto = true; s.contacts.push("minto"); s.affinity.minto = 10;
      const mk = (id, day, messages) => ({ id, originId: id, day, chapter: 1,
        msg: { id, sender: "minto", type: "chat", messages }, read: false, done: false, replyState: "none", log: [] });
      // 前日に届いた3通と、今朝届いた2通。どちらも「開いた時点で既に届いている」過去分。
      s.inbox = [
        mk("bulk_past_day", 4, ["昨日の一通目", "昨日の二通目", "昨日の三通目"]),
        mk("bulk_today", 5, ["今朝の一通目", "今朝の二通目"]),
      ];
      QA.ui.showScreen("home", document.createElement("div"));
      QA.start = performance.now();
      eval(`(${observer})()`);
      QA.opened = QA.phone.openLime({ sender: "minto" });
    }, OBSERVER.toString());
    // 全5通がそろうまで待つ（旧挙動では打ち込み演出つきで約3.4秒かかる）。
    await page.waitForFunction(() => document.querySelectorAll(".lime-chat .lime-row.peer .lime-bubble").length >= 5);
    const seen = await page.evaluate(() => ({ ...QA.seen,
      items: QA.core.state.inbox.map(i => ({ id: i.id, read: i.read, done: i.done })) }));
    assert.equal(seen.typing, 0, "過去分に打ち込み演出（…）は出ない");
    assert.equal(seen.bubbles.length, 5, `吹き出しは5通: ${JSON.stringify(seen.bubbles.map(b => b.text))}`);
    assert(seen.bubbles.every(b => b.past), "過去分は履歴と同じ .past の出方で描かれる");
    // 一括表示なら最初と最後の吹き出しはほぼ同時。旧挙動では1通ごとに約680msずつ空く（5通で約2.7秒差）。
    const spread = seen.bubbles.at(-1).t - seen.bubbles[0].t;
    assert(spread < 1200, `全通が一括で出る（最初と最後の差 ${Math.round(spread)}ms）`);
    assert.deepEqual(seen.bubbles.map(b => b.text),
      ["昨日の一通目", "昨日の二通目", "昨日の三通目", "今朝の一通目", "今朝の二通目"]);
    assert(seen.items.every(i => i.read && i.done), "一括表示でも既読・完了は従来どおり付く");
    // 相手を指定して開いたトークの下のボタンは「‹ トーク一覧へ」。一覧に戻ってから「スマホを閉じる」で閉じる。
    await control(page, "phone-next").waitFor();
    await control(page, "phone-next").click();
    await control(page, "phone-close").click();
    await page.evaluate(() => QA.opened);
    await page.locator(".phone-overlay").waitFor({ state: "detached" });
  }, { viewport: { width: 390, height: 844 } });

  await check("story-delivery-still-animates", async page => {
    page.setDefaultTimeout(30000);
    await page.evaluate(async (observer) => {
      window.QA = { core: await import("./js/core/state.js"), phone: await import("./js/daily/phone.js"),
        ui: await import("./js/core/ui.js") };
      const s = QA.core.newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 30000, stamina: 100 });
      Object.assign(s.flags, { _lime_tut: 1, _lime_opened: true });
      QA.ui.showScreen("home", document.createElement("div"));
      QA.start = performance.now();
      eval(`(${observer})()`);
      const item = QA.phone.deliverLimeMessage({ id: "bulk_story", sender: "sumi",
        messages: ["場面の一通目", "場面の二通目"], close_label: "スマホを閉じる" });
      QA.opened = QA.phone.openLime({ story: { items: [item], title: "場面", time: "昼", sequential: true } });
    }, OBSERVER.toString());
    await control(page, "phone-next").waitFor();
    const seen = await page.evaluate(() => QA.seen);
    assert(seen.typing >= 1, "場面の中で届く分は打ち込み演出つきで1件ずつ流れる");
    assert.equal(seen.bubbles.length, 2);
    assert(seen.bubbles.every(b => !b.past), "場面の分は .past にならない");
    await control(page, "phone-next").click();
    await page.evaluate(() => QA.opened);
  }, { viewport: { width: 390, height: 844 } });
});
