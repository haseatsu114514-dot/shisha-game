import { CARD_KEY, cardSession } from "./backup-status.js";
import { CLOUD_SAVE_CONFLICT, CLOUD_SAVE_MAX_LENGTH, CLOUD_SAVE_TOO_LARGE } from "./cloud-save-sync.js";

const conflict = () => new Error(CLOUD_SAVE_CONFLICT);
export const newSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  byte => byte.toString(16).padStart(2, "0")).join("");

export function cardApi(config) {
  if (config?.recoveryCards !== true || !/^[a-z][a-z0-9-]{2,29}$/.test(config.projectId)) return null;
  const url = `https://asia-northeast1-${config.projectId}.cloudfunctions.net/recovery`;
  return async (action, fields) => {
    if (fields.payload?.length > CLOUD_SAVE_MAX_LENGTH) throw new Error(CLOUD_SAVE_TOO_LARGE);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(url, {
        method: "POST", credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        signal: controller.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...fields }),
      });
      const result = await res.json();
      if (res.ok && !result.error) return result;
      if (result.error === "conflict") throw conflict();
      if (result.error === "size") throw new Error(CLOUD_SAVE_TOO_LARGE);
      throw new Error("recovery-" + result.error);
    } finally { clearTimeout(timer); }
  };
}

// 復元の鍵はカードだけに持たせる。端末にはこの端末専用の書き込み権限だけを残す。
export function bindDevice(config, result, device, digest) {
  if (!/^[a-f0-9]{32}$/.test(result.id) || !Number.isSafeInteger(result.revision) || result.revision < 1) throw conflict();
  localStorage.setItem(CARD_KEY, JSON.stringify({
    projectId: config.projectId, id: result.id, revision: result.revision, device, digest,
  }));
}

export async function uploadCard(config, session, snapshot, protect) {
  const api = cardApi(config);
  if (!api || config.projectId !== session.projectId || !snapshot) throw conflict();
  if (snapshot.digest === session.digest) return;
  const { id, device, revision } = session;
  const { payload, digest } = snapshot;
  const result = await api("write", { id, device, revision, payload, digest, protect: !!protect });
  const current = cardSession();
  if (current?.device !== device || current.revision !== revision || result.revision !== revision + 1) throw conflict();
  bindDevice(config, { id, revision: result.revision }, device, digest);
}
