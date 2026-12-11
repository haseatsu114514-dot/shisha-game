// 本編の様式の移行と検査用の旧描画。
import assert from "node:assert/strict";
import { LOOKS, BASE_LOOK, PLAYER_DEFAULT_LOOK, LOOK_VERSION, LOOK_CHAPTERS, defaultLook, normalizeLook, effectiveLook, migrateLook } from "../js/core/look.js";

assert.deepEqual(LOOKS.map((look) => look.id), ["classic", "vertical"], "新版（neo）は削除した（VSO02）");
assert.equal(BASE_LOOK, "classic", "何も重ねない素の様式は旧版");
assert.equal(PLAYER_DEFAULT_LOOK, "vertical", "プレイヤーの既定は縦画面（LK24。2026-11-27 オーナー「縦画面をメインにする」）");
assert.equal(LOOK_VERSION, 4);
assert.deepEqual(Object.keys(LOOK_CHAPTERS), ["vertical"]);
assert.equal(LOOK_CHAPTERS.vertical, null, "縦画面はすべての章（VPN17。第1章から作り、日常パートを第2章以降へ広げた）");

// 自動操作と、回帰テスト用サーバーが付ける印を別々に切り替える。
const withBrowser = (webdriver, fixture, run) => {
  const globals = {
    navigator: { webdriver },
    document: { documentElement: { hasAttribute: (name) => name === "data-source-stage-fixture" && fixture } },
  };
  const before = Object.getOwnPropertyDescriptors(globalThis);
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }
  try { return run(); } finally {
    for (const key of Object.keys(globals)) {
      if (before[key]) Object.defineProperty(globalThis, key, before[key]); else delete globalThis[key];
    }
  }
};
const asPlayer = (run) => withBrowser(false, false, run);
const asAutomation = (run) => withBrowser(true, false, run);
const asFixture = (run) => withBrowser(true, true, run);

assert.equal(asPlayer(defaultLook), "vertical", "プレイヤーの端末の既定は縦画面（LK24）");
assert.equal(asAutomation(defaultLook), "vertical", "通常の自動ブラウザも縦画面");
assert.equal(asFixture(defaultLook), "classic", "回帰テストの舞台は旧版");
assert.equal(withBrowser(false, true, defaultLook), "vertical", "人がテスト用サーバーを開いても縦画面");
assert.equal(defaultLook(), "vertical", "ブラウザ外でも本編の既定値を返す");

for (const bad of [undefined, null, "", "ds", "retro", "NEO", 1, {}]) {
  assert.equal(asPlayer(() => normalizeLook(bad)), "vertical", `知らない値はプレイヤーの既定: ${String(bad)}`);
  assert.equal(asAutomation(() => normalizeLook(bad)), "vertical", `知らない値は本編の既定: ${String(bad)}`);
  assert.equal(asFixture(() => normalizeLook(bad)), "classic", `知らない値は回帰テストの既定: ${String(bad)}`);
}
for (const { id } of LOOKS) {
  assert.equal(asAutomation(() => normalizeLook(id)), "vertical");
  assert.equal(asFixture(() => normalizeLook(id)), id);
}
// 削除した新版（neo）の値は、回帰テストの舞台でも素の様式へ戻す
assert.equal(asFixture(() => normalizeLook("neo")), "classic");

for (const chapter of [undefined, 1, 2, 3, 4, 5]) {
  for (const { id } of LOOKS) {
    assert.equal(asAutomation(() => effectiveLook(id, chapter)), "vertical");
    assert.equal(asFixture(() => effectiveLook(id, chapter)), id);
  }
}

// 旧設定・すでに移行済みの設定を含めて、どの版から起動しても本編は縦画面。
for (const lookVersion of [undefined, 1, 2, 3, LOOK_VERSION]) {
  for (const look of [undefined, "classic", "neo", "retro", "vertical"]) {
    const cfg = { look, lookVersion, bgmVolume: 0.2 };
    assert.equal(asPlayer(() => migrateLook(cfg)), "vertical");
    assert.deepEqual(cfg, { look: "vertical", lookVersion: LOOK_VERSION, bgmVolume: 0.2 });
    assert.equal(asAutomation(() => migrateLook({ look, lookVersion })), "vertical");
    assert.equal(asFixture(() => migrateLook({ look, lookVersion })), look === "vertical" ? "vertical" : "classic");
  }
}
console.log("look: ok");
