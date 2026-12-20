// 保存したページを閉じても、サーバーから受領通知が来るまで未送信の印を残す。
export const CLOUD_SAVE_SESSION_KEY = "suien_cloud_save_enabled";
export const CARD_KEY = "suien_recovery_session";
const STATUS = "suien_backup_status";
const GUIDE = "suien_backup_guide";

export function cardSession() {
  try {
    const card = JSON.parse(localStorage.getItem(CARD_KEY));
    if (/^[a-f0-9]{32}$/.test(card?.id) && /^[a-f0-9]{32}$/.test(card.device)
      && Number.isSafeInteger(card.revision) && card.revision > 0 && /^[a-f0-9]{64}$/.test(card.digest)) return card;
  } catch { /* 破損・保存禁止なら送らない */ }
  return null;
}

export function backupStatus() {
  try { return JSON.parse(localStorage.getItem(STATUS)) || {}; } catch { return {}; }
}

export function pendingBackup(protect = false) {
  const previous = backupStatus();
  const pending = { token: crypto.randomUUID(), protect: protect || !!previous.protect, at: previous.at };
  localStorage.setItem(STATUS, JSON.stringify(pending));
  return pending;
}

export function finishBackup(token, error) {
  const current = backupStatus();
  if (current.token !== token) return false;
  const result = error ? { ...current, error } : { at: Date.now() };
  localStorage.setItem(STATUS, JSON.stringify(result));
  return true;
}

export function backupLabel() {
  try {
    const type = cardSession() ? "復旧カード" : localStorage.getItem(CLOUD_SAVE_SESSION_KEY) === "1" ? "Google" : null;
    if (!type) return "このブラウザにのみ保存";
    const { token, at, error } = backupStatus();
    const date = at ? new Date(at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
    if (token || error) return [error || "バックアップ待ち", date && "前回 " + date].filter(Boolean).join(" ／ ");
    return date ? type + "にバックアップ済み　" + date : "バックアップを確認してください";
  } catch { return ""; }
}

export function clearBackupStatus() { localStorage.removeItem(STATUS); }

export function needsGuide() {
  try {
    if (localStorage.getItem(GUIDE)) return false;
    localStorage.setItem(GUIDE, "1");
    return true;
  } catch { return false; }
}

/** 案内がまだ出ていないかだけを見る（印は付けない）。出す場所を選ぶ側が needsGuide で確定させる。 */
export function guidePending() {
  try { return !localStorage.getItem(GUIDE); } catch { return false; }
}
