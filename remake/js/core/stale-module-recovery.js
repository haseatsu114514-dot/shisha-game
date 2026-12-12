// 公開更新で旧版の JS チャンクが消えた後に動的 import が失敗すると、
// 呼び出し側が失敗を握りつぶした場合に背景だけ残って操作不能になる（#3463 の 12/02 再発分）。
// 起動画面の失敗受け皿（index.html の fail）は起動完了とともに外れるため、
// 起動後の取得失敗はこちらで拾い、既存オートセーブへ戻る導線だけを出す。
// 進行中の未確定な状態はここでは一切保存しない（保存境界は従来どおり）。
// DOM へ触れる部分は notify の注入に寄せ、判定と手順は Node で単体テストできる形にする。

const DYNAMIC_IMPORT_FAILURE = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script/i;

/** 動的 import の取得失敗（旧版チャンクの 404 等）かどうかを、エラー文面だけで判定する。 */
export function isDynamicImportFailure(error) {
  if (error?.name === "ChunkLoadError") return true;
  const message = typeof error === "string" ? error : error?.message || "";
  return DYNAMIC_IMPORT_FAILURE.test(message);
}

/**
 * 取得失敗を一度だけ案内へつなぐ本体。
 * notify({ canResume, onReload }) が案内表示の差し込み口。
 * onReload は「再開要求（canResume の時だけ）→ 再読み込み」の順で、保存はしない。
 */
export function createStaleModuleRecovery({ canResume, requestResume, reload, notify }) {
  let shown = false;
  const handle = (error) => {
    if (shown || !isDynamicImportFailure(error)) return false;
    shown = true;
    notify({
      canResume: !!canResume(),
      onReload: () => {
        if (canResume()) requestResume();
        reload();
      },
    });
    return true;
  };
  return {
    handleError: (event) => event?.defaultPrevented ? false : handle(event?.error ?? event),
    handleRejection: (event) => event?.defaultPrevented ? false : handle(event?.reason ?? event),
    get shown() { return shown; },
  };
}

/** 既定の案内表示: 更新通知と同じ #update-note の体裁（base.css）で帯を画面上部へ出す。 */
function showRecoveryNote({ canResume, onReload }) {
  if (typeof document === "undefined" || document.getElementById("update-note")) return;
  const note = document.createElement("div");
  note.id = "update-note";
  note.dataset.test = "stale-module-note";
  const go = document.createElement("button");
  go.type = "button";
  go.className = "update-go";
  go.dataset.test = "stale-module-reload";
  go.textContent = canResume
    ? "読み込みに失敗しました ── タップで再読み込み（オートセーブから再開）"
    : "読み込みに失敗しました ── タップで再読み込み";
  go.addEventListener("click", () => {
    go.disabled = true;
    onReload();
  });
  const close = document.createElement("button");
  close.type = "button";
  close.className = "update-close";
  close.setAttribute("aria-label", "閉じる");
  close.textContent = "×";
  close.addEventListener("click", () => note.remove());
  note.append(go, close);
  document.body.append(note);
}

/** window の error / unhandledrejection へ接続する。戻り値は切り離し関数。 */
export function installStaleModuleRecovery({ target = window, notify = showRecoveryNote, ...deps } = {}) {
  const recovery = createStaleModuleRecovery({ ...deps, notify });
  const onError = (event) => recovery.handleError(event);
  const onRejection = (event) => recovery.handleRejection(event);
  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);
  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
}
