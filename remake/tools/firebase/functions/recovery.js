"use strict";
const { createHash, randomBytes } = require("node:crypto");
const { isIP } = require("node:net");

const key = () => randomBytes(16).toString("hex");
const hash = value => createHash("sha256").update(value).digest("hex");
const statuses = { invalid: 400, conflict: 409, size: 413, limit: 429, unavailable: 503 };
class RecoveryError extends Error {}
function requireValue(value, error = "invalid") {
  if (!value) throw new RecoveryError(error);
}

const fields = {
  create: ["card", "device", "payload", "digest"],
  read: ["card"],
  write: ["id", "device", "revision", "payload", "digest", "protect"],
  rotate: ["card", "revision", "newCard", "device"],
  disable: ["id", "device", "revision"],
};

function validate(request) {
  requireValue(request && typeof request.action === "string" && Object.hasOwn(fields, request.action));
  const names = fields[request.action];
  requireValue(Object.keys(request).length === names.length + 1);
  const secrets = new Set();
  for (const field of names) {
    const value = request[field];
    switch (field) {
      case "revision": requireValue(Number.isSafeInteger(value) && value > 0); break;
      case "protect": requireValue(typeof value === "boolean"); break;
      case "digest": requireValue(typeof value === "string" && /^[a-f0-9]{64}$/.test(value)); break;
      case "payload":
        requireValue(typeof value === "string");
        requireValue(value.length <= 950000, "size");
        requireValue(/^SUIEN-SAVE2:[A-Za-z0-9+/]+={0,2}$/.test(value));
        break;
      default:
        requireValue(typeof value === "string" && /^[a-f0-9]{32}$/.test(value) && !secrets.has(value));
        secrets.add(value);
    }
  }
}

// 発行と照合は複数のインスタンスにまたがって制限する。生の IP を保存せず、
// ハッシュの先頭だけを使って制限用文書の総数を抑える。
async function throttle(db, bucket, creating) {
  const ref = db.doc("recoveryLimits/" + bucket);
  const minute = Math.floor(Date.now() / 60000);
  await db.runTransaction(async tx => {
    const old = (await tx.get(ref)).data();
    const stats = old?.minute === minute ? old : { minute, creates: 0, checks: 0 };
    if (creating) requireValue(++stats.creates <= 20, "limit");
    else requireValue(++stats.checks <= 60, "limit");
    tx.set(ref, stats);
  });
}

// カードは復元専用。端末での通常セーブに必要な鍵を別にする。
// 更新時に読むのは小さい管理文書だけ。本文の文書は最大3件を再利用する。
async function execute(db, request, bucket) {
  validate(request);
  const { action, card, newCard, device, payload, digest, revision, protect } = request;
  const cardRef = value => db.doc("recoveryCards/" + hash(value));
  const deviceHash = device && hash(device);
  if (card) await throttle(db, bucket, action === "create");

  const result = await db.runTransaction(async tx => {
    const id = action === "create" ? key() : card ? (await tx.get(cardRef(card))).data()?.id : request.id;
    requireValue(id);
    const ref = db.doc("recoverySaves/" + id);
    const slot = index => ref.collection("versions").doc(String(index));
    const now = Date.now();

    if (action === "create") {
      requireValue(!(await tx.get(cardRef(card))).exists, "conflict");
      tx.create(cardRef(card), { id });
      tx.create(ref, { revision: 1, deviceHash, cardHash: hash(card), order: [0], protectedSlot: null });
      tx.create(slot(0), { revision: 1, payload, digest, updatedAt: now });
      return { id, revision: 1 };
    }

    const meta = (await tx.get(ref)).data();
    if (!meta || (card ? meta.cardHash !== hash(card) : meta.deviceHash !== deviceHash)) return null;
    if (action === "read") {
      const docs = await tx.getAll(...meta.order.map(slot));
      requireValue(docs.every(doc => doc.exists), "unavailable");
      const [latest, ...history] = docs.map(doc => doc.data());
      requireValue(latest.revision === meta.revision, "unavailable");
      return { id, ...latest, history };
    }

    // 書き込み成功後、応答だけ届かなかった場合は同じ版番号を返す。
    // 端末認証後、直前の版の再試行時だけ本文側の digest を調べる。
    if (action === "write" && revision + 1 === meta.revision) {
      const latest = (await tx.get(slot(meta.order[0]))).data();
      if (latest?.digest === digest) return { revision: meta.revision };
    }
    requireValue(revision === meta.revision, "conflict");
    if (action === "rotate") {
      requireValue(deviceHash !== meta.deviceHash && hash(newCard) !== meta.deviceHash);
      requireValue(!(await tx.get(cardRef(newCard))).exists, "conflict");
      tx.create(cardRef(newCard), { id });
      tx.delete(cardRef(card));
      tx.update(ref, { deviceHash, cardHash: hash(newCard) });
      return { id, revision };
    }
    if (action === "disable") {
      // Google への移行が済んだ端末からのみ呼ぶ。進行が更新されていれば上で中止。
      tx.delete(db.doc("recoveryCards/" + meta.cardHash));
      for (const index of meta.order) tx.delete(slot(index));
      tx.delete(ref);
      return { ok: true };
    }

    const protectedSlot = protect ? meta.order[0] : meta.protectedSlot;
    const index = [0, 1, 2].find(i => !meta.order.includes(i))
      ?? meta.order.findLast(i => i !== meta.order[0] && i !== protectedSlot);
    const order = [index, ...meta.order.filter(i => i !== index)];
    tx.set(slot(index), { revision: revision + 1, payload, digest, updatedAt: now });
    tx.update(ref, { revision: revision + 1, protectedSlot, order });
    return { revision: revision + 1 };
  });

  if (!result) {
    if (!card) await throttle(db, bucket, false);
    throw new RecoveryError("invalid");
  }
  return result;
}

// Cloud Run の直前のプロキシが追加したアドレスだけを使用する。
function clientBucket(req) {
  const forwarded = req.get("X-Forwarded-For")?.split(",").at(-1).trim();
  return hash(isIP(forwarded) ? forwarded : req.ip || "unknown").slice(0, 4);
}

function handler(db, emulator = false) {
  // 連打で毎回 DB に到達しないよう、インスタンス内でも制限する。
  const counts = new Map();
  let minute;
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.vary("Origin");
    const origin = req.get("Origin");
    if (origin !== "https://haseatsu114514-dot.github.io"
      && !(emulator && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
      return res.status(403).json({ error: "invalid" });
    }
    res.set("Access-Control-Allow-Origin", origin);
    if (req.method === "OPTIONS") {
      res.set("Access-Control-Allow-Methods", "POST");
      res.set("Access-Control-Allow-Headers", "Content-Type");
      return res.status(204).end();
    }
    if (req.method !== "POST") return res.status(405).json({ error: "invalid" });
    if (!req.is("application/json")) return res.status(415).json({ error: "invalid" });
    try {
      requireValue(req.rawBody.length <= 952000, "size");
      const bucket = clientBucket(req);
      const current = Math.floor(Date.now() / 60000);
      if (minute !== current) { counts.clear(); minute = current; }
      counts.set(bucket, (counts.get(bucket) || 0) + 1);
      requireValue(counts.get(bucket) <= 300, "limit");
      return res.json(await execute(db, req.body, bucket));
    } catch (err) {
      // リクエスト本体や Firestore の例外（鍵や保存内容）を記録・返却しない。
      const error = err instanceof RecoveryError ? err.message : "unavailable";
      return res.status(statuses[error]).json({ error });
    }
  };
}

module.exports = { handler };
