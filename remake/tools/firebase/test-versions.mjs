// 手動検査専用。Firebase の本番や管理者権限は使わない。
// このフォルダで firebase emulators:start --only firestore --project demo-suien を起動。
// npm install --no-save --package-lock=false --ignore-scripts @firebase/app @firebase/firestore
// node test-versions.mjs [--scale]   ポート変更時は FIRESTORE_EMULATOR_HOST=127.0.0.1:8093
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "@firebase/app";
import * as sdk from "@firebase/firestore";
import { createSaveRemote } from "../../js/core/cloud-save-firebase.js";

const host = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
assert.match(host, /^(localhost|127\.0\.0\.1):\d+$/);
const port = Number(host.split(":")[1]);
const run = Date.now();

async function player(name, check) {
  const uid = "test-" + run + "-" + name;
  const app = initializeApp({ projectId: "demo-suien" }, uid);
  const db = sdk.getFirestore(app);
  try {
    sdk.connectFirestoreEmulator(db, "127.0.0.1", port, { mockUserToken: { sub: uid } });
    await check(uid, db, createSaveRemote(sdk, db, true));
  } finally {
    await sdk.terminate(db);
    await deleteApp(app);
  }
}

const save = (n, length = 32) => ({
  payload: ("SUIEN-SAVE2:" + n).padEnd(length, "Q"),
  digest: n.toString(16).padStart(64, "0"),
});
const denied = promise => assert.rejects(promise, { code: "permission-denied" });
sdk.setLogLevel("silent");
await player("owner", async (uid, db, v2) => {
  const legacy = createSaveRemote(sdk, db, false);
  await legacy.write(uid, 0, save(1));
  await v2.write(uid, 1, save(2), { protect: true });
  await v2.write(uid, 2, save(3));
  await v2.write(uid, 3, save(4));
  const { history } = await v2.read(uid, { history: true });
  assert.deepEqual(history.map(row => row.payload), [save(3).payload, save(1).payload]);
  const ref = sdk.doc(db, "gameSaves", uid);
  const slot = sdk.doc(ref, "versions", "a");
  const updatedAt = sdk.serverTimestamp();
  // 旧形式への逆戻り、親と本文の単独更新、別人による読み込み／更新を拒否する。
  await denied(sdk.setDoc(ref, { ...save(5), revision: 5, updatedAt }));
  await denied(sdk.setDoc(slot, { ...save(5), revision: 5, updatedAt }));
  await denied(sdk.updateDoc(ref, { revision: 5, updatedAt }));
  await player("other", async (_, other, remote) => {
    await denied(remote.read(uid));
    await denied(sdk.getDocFromServer(sdk.doc(other, "gameSaves", uid, "versions", "a")));
    await denied(sdk.setDoc(sdk.doc(other, "gameSaves", uid), { ...save(5), revision: 5, updatedAt }));
  });
  await denied(v2.write(uid, 4, save(5, 950001)));
  await denied(v2.write(uid, 4, { ...save(5), digest: "bad" }));
  await v2.write(uid, 4, save(5, 950000));
  assert.equal(await v2.revision(uid), 5);
  assert.equal((await v2.read(uid)).payload, save(5, 950000).payload);
});
console.log("Firestore の移行・履歴・容量・アクセス権 OK");

if (process.argv.includes("--scale")) {
  // 実機や本番での同時接続数・課金を予測するものではない。
  for (let base = 0; base < 1000; base += 20) {
    await Promise.all(Array.from({ length: 20 }, (_, i) => player(base + i, async (uid, _, remote) => {
      const data = save(base + i, 128 * 1024);
      assert.equal(await remote.write(uid, 0, data), 1);
      const actual = await remote.read(uid);
      assert.equal(actual.payload, data.payload);
      assert.equal(actual.digest, data.digest);
      assert.equal(actual.revision, 1);
    })));
    if ((base + 20) % 100 === 0) console.log(base + 20, "/ 1000");
  }
}
