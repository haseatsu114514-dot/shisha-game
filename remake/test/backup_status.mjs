import assert from "node:assert/strict";
import { test } from "node:test";
import { backupLabel, backupStatus, cardSession, finishBackup, guidePending, needsGuide, pendingBackup } from "../js/core/backup-status.js";
import { bindDevice, cardApi, newSecret, uploadCard } from "../js/core/recovery-client.js";

function device() {
  const map = new Map();
  globalThis.localStorage = {
    getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k),
  };
}

test("後から終わった古い通信で未送信を消さず、再試行まで上書き保護を維持する", () => {
  device();
  localStorage.setItem("suien_cloud_save_enabled", "1");
  const old = pendingBackup(true);
  const latest = pendingBackup();
  assert.equal(finishBackup(old.token), false);
  assert.equal(backupStatus().token, latest.token);
  assert.equal(backupStatus().protect, true);
  assert.equal(finishBackup(latest.token, "未送信"), true);
  assert.match(backupLabel(), /未送信/);
  assert.equal(finishBackup(latest.token), true);
  assert.match(backupLabel(), /バックアップ済み/);
  assert.equal(pendingBackup().protect, false);
});

test("初回案内は未表示の確認だけでは消費されず、表示の確定で一度だけになる（#5640）", () => {
  device();
  assert.equal(guidePending(), true);
  assert.equal(guidePending(), true); // 確認だけでは印が付かない＝出す場所を後から選べる
  assert.equal(needsGuide(), true);
  assert.equal(guidePending(), false);
  assert.equal(needsGuide(), false);
});

test("配備前はカード API 無効。保存中に端末の鍵が変わっても上書きしない", async t => {
  device();
  const config = { projectId: "suien-test", recoveryCards: true };
  assert.equal(cardApi({ projectId: config.projectId }), null);
  const record = { id: newSecret(), revision: 1 };
  const next = newSecret();
  const digest = "1".repeat(64);
  bindDevice(config, record, newSecret(), digest);
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, request) => {
    calls++;
    assert.equal(url, "https://asia-northeast1-suien-test.cloudfunctions.net/recovery");
    assert.equal(JSON.parse(request.body).protect, true);
    bindDevice(config, record, next, digest);
    return Response.json({ revision: 2 });
  });
  await uploadCard(config, cardSession(), { digest }, false);
  assert.equal(calls, 0);
  await assert.rejects(uploadCard(config, cardSession(), { digest: "2".repeat(64), payload: "test" }, true), /conflict/);
  assert.equal(calls, 1);
  assert.equal(cardSession().device, next);
});
