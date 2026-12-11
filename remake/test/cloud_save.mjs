import assert from "node:assert/strict";
import test from "node:test";
import { CLOUD_SAVE_CONFLICT, CLOUD_SAVE_MAX_LENGTH, createCloudSaveSync, saveDigest } from "../js/core/cloud-save-sync.js";

async function snapshot(day) {
  const slots = [{ key: "suien_remake_save", raw: JSON.stringify({ day }) }];
  return { payload: `SUIEN-SAVE2:${btoa(slots[0].raw)}`, digest: await saveDigest(slots) };
}

function backend() {
  const saves = new Map();
  return {
    async read(uid) { return saves.get(uid) ?? null; },
    async write(uid, expected, contents) {
      const revision = saves.get(uid)?.revision ?? 0;
      if (revision !== expected) throw new Error(CLOUD_SAVE_CONFLICT);
      saves.set(uid, { ...contents, revision: revision + 1 });
      return revision + 1;
    },
  };
}

function device(remote) {
  let local = null;
  const history = new Map();
  const storage = {
    getItem: key => history.get(key) ?? null,
    setItem: (key, value) => history.set(key, value),
    removeItem: key => history.delete(key),
  };
  return {
    sync: createCloudSaveSync({ remote, readLocal: async () => local, storage, projectId: "test" }),
    set: value => { local = value; },
  };
}

test("a device enrolls explicitly and subsequent progress is uploaded once", async () => {
  const remote = backend();
  const { sync, set } = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  set(day1);
  await sync.autoUpload("player");
  assert.equal(await remote.read("player"), null);
  await sync.upload("player", day1, null);
  set(day2);
  await sync.autoUpload("player");
  await sync.autoUpload("player");
  assert.deepEqual(await remote.read("player"), { ...day2, revision: 2 });
  await sync.autoUpload("other-player");
  assert.equal(await remote.read("other-player"), null);
  sync.disconnect("player");
  set(await snapshot(3));
  await sync.autoUpload("player");
  assert.equal((await remote.read("player")).revision, 2);
});

test("a second device can restore but cannot overwrite a newer server revision automatically", async () => {
  const remote = backend();
  const phone = device(remote);
  const laptop = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  const day3 = await snapshot(3);
  phone.set(day1);
  await phone.sync.upload("player", day1, null);
  const { local, stored } = await laptop.sync.inspect("player");
  assert.equal(local, null);
  assert.equal(stored.payload, day1.payload);
  laptop.set(day1);
  laptop.sync.restored("player", stored);
  await laptop.sync.autoUpload("player");
  assert.equal((await remote.read("player")).revision, 1);
  phone.set(day2);
  await phone.sync.autoUpload("player");
  laptop.set(day3);
  await assert.rejects(laptop.sync.autoUpload("player"), /cloud-save-conflict/);
  assert.deepEqual(await remote.read("player"), { ...day2, revision: 2 });
  const conflict = await laptop.sync.inspect("player");
  await laptop.sync.upload("player", conflict.local, conflict.stored);
  assert.deepEqual(await remote.read("player"), { ...day3, revision: 3 });
});

test("retry after a failed network write uses the same server revision", async () => {
  const remote = backend();
  const write = remote.write;
  const { sync, set } = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  set(day1);
  await sync.upload("player", day1, null);
  set(day2);
  remote.write = async () => { throw new Error("offline"); };
  await assert.rejects(sync.autoUpload("player"), /offline/);
  assert.equal((await remote.read("player")).revision, 1);
  remote.write = write;
  await sync.autoUpload("player");
  assert.deepEqual(await remote.read("player"), { ...day2, revision: 2 });
});

test("the manual upload checks the confirmed data and rejects an oversized save", async () => {
  const remote = backend();
  const { sync, set } = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  set(day2);
  await assert.rejects(sync.upload("player", day1, null), /cloud-save-conflict/);
  const oversized = { ...day2, payload: "x".repeat(CLOUD_SAVE_MAX_LENGTH + 1) };
  set(oversized);
  await assert.rejects(sync.upload("player", oversized, null), /cloud-save-too-large/);
  assert.equal(await remote.read("player"), null);
});

test("a first backup cannot replace a save created after the account was checked", async () => {
  const remote = backend();
  const phone = device(remote);
  const laptop = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  phone.set(day1);
  const { local, stored } = await phone.sync.inspect("player");
  assert.equal(stored, null);

  laptop.set(day2);
  await laptop.sync.upload("player", day2, null);
  await assert.rejects(phone.sync.upload("player", local, stored), /cloud-save-conflict/);
  assert.deepEqual(await remote.read("player"), { ...day2, revision: 1 });
});

test("a guest creates a backup without enrollment, then syncs subsequent progress", async () => {
  const remote = backend();
  const { sync, set } = device(remote);
  assert.equal(await sync.autoUploadGuest("guest"), false);
  assert.equal(await remote.read("guest"), null);

  const day1 = await snapshot(1);
  set(day1);
  assert.equal(await sync.autoUploadGuest("guest"), true);
  assert.deepEqual(await remote.read("guest"), { ...day1, revision: 1 });
  assert.equal(await sync.autoUploadGuest("guest"), false);

  const day2 = await snapshot(2);
  set(day2);
  assert.equal(await sync.autoUploadGuest("guest"), false);
  assert.deepEqual(await remote.read("guest"), { ...day2, revision: 2 });
});

test("a guest with no sync history cannot overwrite an existing different save", async () => {
  const remote = backend();
  const first = device(remote);
  const reopened = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  first.set(day1);
  await first.sync.autoUploadGuest("guest");
  reopened.set(day2);
  await assert.rejects(reopened.sync.autoUploadGuest("guest"), /cloud-save-conflict/);
  assert.deepEqual(await remote.read("guest"), { ...day1, revision: 1 });
});

test("a guest with the same save can resume syncing without an extra write", async () => {
  const remote = backend();
  const first = device(remote);
  const reopened = device(remote);
  const day1 = await snapshot(1);
  const day2 = await snapshot(2);
  first.set(day1);
  await first.sync.autoUploadGuest("guest");

  reopened.set(day1);
  assert.equal(await reopened.sync.autoUploadGuest("guest"), false);
  assert.equal((await remote.read("guest")).revision, 1);
  reopened.set(day2);
  await reopened.sync.autoUploadGuest("guest");
  assert.deepEqual(await remote.read("guest"), { ...day2, revision: 2 });
});
