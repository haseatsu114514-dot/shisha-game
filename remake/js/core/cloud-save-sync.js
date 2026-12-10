// 端末が最後に同期した版を覚え、サーバーが同じ版のときだけ自動で更新する。
export const CLOUD_SAVE_MAX_LENGTH = 950000;
export const CLOUD_SAVE_CONFLICT = "cloud-save-conflict";
export const CLOUD_SAVE_TOO_LARGE = "cloud-save-too-large";

export async function saveDigest(slots) {
  // 書き出しのたびに変わる exportedAt を比較の対象から外す。
  const content = JSON.stringify([slots.map(({ key, raw }) => [key, raw]), slots.progress, slots.config]);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function createCloudSaveSync({ remote, readLocal, storage, projectId }) {
  const keyFor = (uid) => `suien_cloud_save:${projectId}:${uid}`;
  const readBase = (uid) => {
    try {
      const base = JSON.parse(storage.getItem(keyFor(uid)));
      if (Number.isSafeInteger(base?.revision) && base.revision > 0
        && /^[a-f0-9]{64}$/.test(base.localDigest)) return base;
    } catch { /* 同期履歴が読めない場合には自動上書きをしない。 */ }
    return null;
  };
  const remember = (uid, revision, localDigest) => {
    if ((readBase(uid)?.revision || 0) <= revision) {
      storage.setItem(keyFor(uid), JSON.stringify({ revision, localDigest }));
    }
  };

  async function upload(uid, snapshot, revision) {
    if (snapshot.payload.length > CLOUD_SAVE_MAX_LENGTH) throw new Error(CLOUD_SAVE_TOO_LARGE);
    const next = await remote.write(uid, revision, { payload: snapshot.payload, digest: snapshot.digest });
    remember(uid, next, snapshot.digest);
  }

  async function inspect(uid) {
    const stored = await remote.read(uid);
    const local = await readLocal();
    if (local && stored?.digest === local.digest) remember(uid, stored.revision, local.digest);
    return { local, stored };
  }

  async function autoUpload(uid) {
    const base = readBase(uid);
    if (!base) return;
    const local = await readLocal();
    if (local && local.digest !== base.localDigest) await upload(uid, local, base.revision);
  }

  return {
    inspect,
    async upload(uid, local, stored) {
      const current = await readLocal();
      if (current?.digest !== local.digest) throw new Error(CLOUD_SAVE_CONFLICT);
      await upload(uid, current, stored?.revision ?? 0);
    },
    autoUpload,
    async autoUploadGuest(uid) {
      if (readBase(uid)) {
        await autoUpload(uid);
        return false;
      }
      const { local, stored } = await inspect(uid);
      if (!local) return false;
      if (stored) {
        if (stored.digest !== local.digest) throw new Error(CLOUD_SAVE_CONFLICT);
        return false;
      }
      await upload(uid, local, 0);
      return true;
    },
    restored(uid, stored) { remember(uid, stored.revision, stored.digest); },
    disconnect(uid) { storage.removeItem(keyFor(uid)); },
  };
}
