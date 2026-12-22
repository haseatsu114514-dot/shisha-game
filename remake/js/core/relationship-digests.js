// 好感度イベントのダイジェスト（#5332）。読み終えた交流を、読んだ順に残して見返す。
// 原稿は data/relationship_digests.json の短縮版が正本。台本から自動で要約しない（2026-12-19 オーナー決定）。
// 記録は会話を最後まで読んだ時だけ。読んだ枝（大会の前後など）に合う1件を選び、読んでいない枝の中身は出さない。
import { DB } from "./data.js";
import { state, sanitizeRelationshipDigests } from "./state.js";
import { chapterDayTitle } from "./chapter-clock.js";

/** data/relationship_digests.json を、ID と台本IDの両方から引けるようにする。 */
export function indexRelationshipDigests(raw) {
  const byId = {}, byDialogue = {};
  for (const entry of Array.isArray(raw?.digests) ? raw.digests : []) {
    if (!entry || typeof entry.id !== "string" || typeof entry.dialogue_id !== "string") continue;
    byId[entry.id] = entry;
    (byDialogue[entry.dialogue_id] ||= []).push(entry);
  }
  return { byId, byDialogue };
}

let indexedRaw = null, indexed = indexRelationshipDigests(null);
/** 読み込んだ原稿（DB.relationshipDigests）の索引。原稿が差し替わった時だけ作り直す。 */
export function relationshipDigestCatalog(raw = DB.relationshipDigests) {
  if (raw !== indexedRaw) { indexedRaw = raw; indexed = indexRelationshipDigests(raw); }
  return indexed;
}

/**
 * 台本ID と、その台本で通った枝のキーから、読んだ内容に合う1件を返す。
 * branches のある件は、そのどれかを通った時だけ。どれも通っていなければ branches の無い件。
 */
export function pickRelationshipDigest(dialogueId, taken = new Set(), catalog = relationshipDigestCatalog()) {
  const list = catalog?.byDialogue?.[dialogueId];
  if (!list?.length) return null;
  return list.find(entry => Array.isArray(entry.branches) && entry.branches.some(key => taken.has(key)))
    || list.find(entry => !Array.isArray(entry.branches)) || null;
}

/**
 * 読み終えた会話のダイジェストを記録する。visited は開始台本と jump 先、
 * taken は台本ID → その台本で通った枝のキーの Set。記録したダイジェストIDを返す。
 * 同じダイジェストを読み直したら、前の記録を消して最後へ移す（「前回」は最後の件）。
 */
export function recordRelationshipDigests(save, visited = [], taken = new Map(), catalog = relationshipDigestCatalog()) {
  if (!save || !catalog?.byDialogue) return [];
  const recorded = [];
  for (const id of new Set(visited)) {
    const digest = pickRelationshipDigest(id, taken.get(id) || new Set(), catalog);
    if (!digest) continue;
    const log = save.relationshipDigests = sanitizeRelationshipDigests(save.relationshipDigests);
    const old = log.findIndex(e => e.id === digest.id);
    if (old >= 0) log.splice(old, 1);
    log.push({ id: digest.id, chapter: save.chapter || 1, when: chapterDayTitle(save) });
    recorded.push(digest.id);
  }
  return recorded;
}

/** 新しい順の記録（原稿が見つからない件は出さない）。 */
export function relationshipDigestLog(save = state, catalog = relationshipDigestCatalog()) {
  const log = Array.isArray(save?.relationshipDigests) ? save.relationshipDigests : [];
  const out = [];
  for (let i = log.length - 1; i >= 0; i--) {
    const digest = catalog?.byId?.[log[i]?.id];
    if (digest) out.push({ ...log[i], digest });
  }
  return out;
}
