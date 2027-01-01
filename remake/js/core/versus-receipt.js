// 配布ページで埋め込まれたVSと、直接開いた本編の保存領域が別になるブラウザ用。
// 本人が希望したときに、受取資格だけを本編の配信元に残す。受取済みかは各セーブで判定する。
const KEY = "suien_vs_clear_receipt_v1";

export function hasClearReceipt() {
  try { return localStorage.getItem(KEY) === "1"; }
  catch { return false; }
}

export function saveClearReceipt() {
  try {
    if (!hasClearReceipt()) localStorage.setItem(KEY, "1");
    return hasClearReceipt();
  } catch { return false; }
}
