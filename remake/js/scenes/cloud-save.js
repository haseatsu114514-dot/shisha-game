import { el } from "../core/util.js";
import { CLOUD_SAVE_SESSION_KEY, layers, modal, toast } from "../core/ui.js";
import { backupStatus, cardSession, CARD_KEY, finishBackup, clearBackupStatus, pendingBackup } from "../core/backup-status.js";
import { cardApi, uploadCard } from "../core/recovery-client.js";
import { chapterDay } from "../core/chapter-clock.js";
import { anySlotSaved } from "../core/state.js";
import { applySlots, exportSaveText, parseSaveText } from "./save-transfer.js";
import { CLOUD_SAVE_CONFLICT, CLOUD_SAVE_TOO_LARGE, createCloudSaveSync, saveDigest } from "../core/cloud-save-sync.js";

// Google 連携または復旧カードを選んだ人の実保存だけを送る。起動時・画面復帰時には送信しない。
const UPLOAD_DELAY = 3000;
const GAME_ROOT = new URL("../../", import.meta.url);
const close = { label: "閉じる", value: null };
let configuration;
let connection;
let opening = false;
let uploading = false;
let backgroundError = null;
let uploadAgain = false;
let uploadTimer = 0;
let retryArmed = false;

function available() {
  try {
    const gamePage = [GAME_ROOT.pathname, `${GAME_ROOT.pathname}index.html`].includes(location.pathname);
    return gamePage && !!crypto.subtle && !new URLSearchParams(location.search).has("trial")
      && localStorage.getItem("suien_debug") !== "1";
  } catch { return false; }
}

function readConfiguration() {
  if (configuration) return configuration;
  // DATA は先に端末の操作を開く。一方で設定の通信が止まると、その後の再確認も
  // バックアップも同じ未完了の Promise を待ち続けるので、本文の受信まで時間を区切る。
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  configuration = fetch(new URL("cloud-save-config.json", GAME_ROOT), { cache: "no-store", signal: controller.signal })
    .then(response => {
      if (!response.ok) throw new Error("config");
      return response.json();
    })
    .then(config => ["apiKey", "authDomain", "projectId", "appId"].every(key =>
      typeof config?.[key] === "string" && config[key].trim()) ? config : null)
    .catch(() => {
      configuration = null;
      return undefined;
    })
    .finally(() => clearTimeout(timer));
  return configuration;
}

/** Google でログインした端末か（ログアウト・ゲストのときは消える）。この印がない端末は Firebase を読まない。 */
function signedIn() {
  try { return localStorage.getItem(CLOUD_SAVE_SESSION_KEY) === "1"; } catch { return false; }
}

/** Google でログインしている間だけ印を残す。ゲストを Google に連携したときは onUser が呼ばれないので、ログインの直後にも書く。 */
function rememberLogin(user) {
  try {
    if (user && !user.isAnonymous) localStorage.setItem(CLOUD_SAVE_SESSION_KEY, "1");
    else localStorage.removeItem(CLOUD_SAVE_SESSION_KEY);
  } catch { /* ログインは現在のタブで使える。 */ }
}

/** 通信が切れていて送れなかったときは、つながったときに1回だけ送り直す。 */
function retryWhenOnline() {
  if (retryArmed) return;
  retryArmed = true;
  window.addEventListener("online", () => {
    retryArmed = false;
    afterLocalSave();
  }, { once: true });
}

function failureLabel(error) {
  if (error.message === CLOUD_SAVE_CONFLICT) return "進行の確認が必要です";
  if (error.message === CLOUD_SAVE_TOO_LARGE) return "容量超過・ファイルに書き出してください";
  if (error.message === "recovery-invalid") return "新しい復旧カードが必要です";
  if (error.message === "login") return "Google の接続を確認してください";
  return "未送信・次の保存で再試行します";
}

async function uploadNow() {
  if (!available()) return;
  if (opening || uploading) { uploadAgain = true; return; }
  const { token, protect } = backupStatus();
  if (!token) return;
  const card = cardSession();
  if (!card && !signedIn()) return;
  if (!navigator.onLine) {
    if (finishBackup(token, "未送信・通信が戻ったら再送します")) toast("このブラウザに保存しました。通信が戻ったら再送します。");
    retryWhenOnline();
    return;
  }
  uploading = true;
  try {
    const config = await readConfiguration();
    if (!config) throw new Error("config");
    if (token !== backupStatus().token) return;
    if (card) {
      await uploadCard(config, card, await readLocal(), protect);
    } else {
      const { firebase, sync } = await connect(config);
      const user = firebase.currentUser();
      if (token !== backupStatus().token || cardSession()) return;
      if (!user || user.isAnonymous || !await sync.autoUpload(user.uid, protect)) throw new Error("login");
    }
    if (finishBackup(token)) toast("バックアップ済み", { ms: 1600 });
  } catch (error) {
    backgroundError = error;
    if (finishBackup(token, failureLabel(error))) toast(failureLabel(error), { kind: "warn" });
    if (!navigator.onLine) retryWhenOnline();
  } finally {
    uploading = false;
    flushWaiting();
  }
}

function flushWaiting() {
  if (!uploadAgain) return;
  uploadAgain = false;
  afterLocalSave();
}

export function afterLocalSave(pending = backupStatus(), immediate = false) {
  if (!available() || !pending.token || pending.token !== backupStatus().token) return;
  clearTimeout(uploadTimer);
  uploadTimer = setTimeout(() => { void uploadNow(); }, immediate ? 0 : UPLOAD_DELAY);
}

async function readLocal() {
  const payload = exportSaveText();
  if (!payload) return null;
  const slots = parseSaveText(payload);
  if (!slots) throw new Error("cloud-save-invalid-local");
  return { payload, slots, digest: await saveDigest(slots) };
}

function connect(config) {
  connection ??= import("../core/cloud-save-firebase.js").then(async ({ connectCloudSave }) => {
    const firebase = await connectCloudSave(config);
    const sync = createCloudSaveSync({ remote: firebase, readLocal, storage: localStorage, projectId: config.projectId });
    firebase.onUser(user => {
      rememberLogin(user);
      backgroundError = null;
    });
    return { firebase, sync };
  }).catch(error => {
    connection = null;
    throw error;
  });
  return connection;
}

function errorMessage(error) {
  if (error.message === "card-unconfirmed") return "カードの発行を確認できませんでした。端末のセーブは残っています。もう一度カードを作ってください。";
  if (error.message === "card-rotate-unconfirmed") return "切り替えを確認できませんでした。新旧のカードを両方残し、新しいカードから順に試してください。";
  if (error.message === "recovery-invalid") return "カードが見つかりません。最新の復旧カードを確認してください。";
  if (error.message === "recovery-limit") return "操作が続いています。しばらく待ってお試しください。";
  if (error.message === CLOUD_SAVE_CONFLICT) return "セーブが更新されています。タイトルの「引き継ぎ＆バックアップ」→「オンラインのセーブを確認」から、残すデータを選んでください。";
  if (error.message === CLOUD_SAVE_TOO_LARGE) return "セーブがクラウドの容量上限を超えています。端末のセーブは引き継ぎ画面から書き出せます。";
  if (error.message === "cloud-save-invalid-remote") return "クラウドにあるセーブを読み込めませんでした。";
  if (["auth/popup-blocked", "auth/disallowed-useragent", "auth/operation-not-supported-in-this-environment"].includes(error.code)) {
    return "Googleログインを開けませんでした。Xなどのアプリの中で遊んでいる場合は、引き継ぎコードをコピーしてからSafariやChromeで開いてください。";
  }
  if (error.code === "auth/unauthorized-domain") return "このアドレスではクラウド保存にログインできません。";
  return "クラウド保存に接続できませんでした。時間をおいてもう一度お試しください。";
}

function summary(label, slots) {
  const save = slots?.[0]?.s;
  if (!save) return `${label}　${slots === undefined ? "この版で読み込めません" : "セーブなし"}`;
  const time = save.savedAt ? new Date(save.savedAt).toLocaleString("ja-JP") : "";
  return `${label}　第${save.chapter || 1}章 DAY ${chapterDay(save)}${time ? `　${time}` : ""}`;
}

async function showCloudSave(config, button, action) {
  if (opening) return;
  opening = true;
  button.disabled = true;
  const onTitle = () => button.isConnected && document.body.dataset.screen === "title"
    && !layers.modal.classList.contains("show") && !layers.wipe?.classList.contains("cover");
  const notify = message => onTitle()
    ? modal({ title: "クラウド保存", body: message, options: [{ ...close, primary: true }] })
    : null;
  try {
    if (uploading) {
      await notify("クラウド保存を確認中です。少し待ってから開いてください。");
      return;
    }
    if (action) {
      const { runRecovery } = await import("./recovery-flow.js");
      await runRecovery({ action, config, readLocal, current: onTitle, notify });
      return;
    }
    const active = cardSession();
    const token = backupStatus().token;
    // カードの保存先と Google への二重送信を避ける。移行は一致を確認したあと本人が選ぶ。
    const saved = async () => {
      if (!active) { finishBackup(token); return; }
      if (!cardApi(config) || !onTitle() || active.device !== cardSession()?.device) return;
      if (!await modal({ title: "Google にも保存できました", body: "復旧カードを無効にし、今後は Google に自動保存しますか？ 古いカードの記録も削除されます。",
        options: [
          { label: "カードを使い続ける", value: false, primary: true, test: "keep-card" },
          { label: "Google に切り替える", value: true, dismiss: false },
        ] })) return;
      if (!onTitle() || firebase.currentUser()?.uid !== user.uid || cardSession()?.device !== active.device ||
          token !== backupStatus().token || (await readLocal())?.digest !== local.digest ||
          (await firebase.read(user.uid))?.digest !== local.digest) throw new Error(CLOUD_SAVE_CONFLICT);
      const { id, device, revision } = active;
      await cardApi(config)("disable", { id, device, revision });
      if (cardSession()?.device === device) {
        localStorage.removeItem(CARD_KEY);
        finishBackup(token);
      }
    };
    const { firebase, sync } = await connect(config);
    if (!onTitle()) return;
    let user = firebase.currentUser();
    let quickBackup = false;
    if (!user || user.isAnonymous) {
      const guestUid = user?.uid;
      const hasLocalSave = anySlotSaved();
      const login = await modal({
        title: "クラウド保存",
        // 以前のゲスト（匿名）のまま残ったクラウドのセーブは、Google を連携すると同じ所から読める（CLS01）
        body: guestUid
          ? "このブラウザーで以前クラウドに送ったセーブは、Googleアカウントを連携すると、ほかの端末でも読み込めます。"
          : "以前Googleで保存したセーブは、同じGoogleアカウントでログインすると読み込めます。",
        options: [
          ...(hasLocalSave || guestUid ? [{ label: guestUid ? "Googleアカウントを連携" : "Googleでバックアップ", value: "backup", primary: true, test: "cloud-save-backup" }] : []),
          ...(guestUid ? [] : [{ label: hasLocalSave ? "ログインして確認" : "Google でログイン", value: "login", primary: !hasLocalSave, test: "cloud-save-login" }]),
          close,
        ],
      });
      if (!login || !onTitle() || firebase.currentUser()?.uid !== guestUid) return;
      quickBackup = login === "backup";
      await firebase.signIn();
      user = firebase.currentUser();
      rememberLogin(user);
      if (guestUid && user && guestUid !== user.uid) sync.disconnect(user.uid);
      if (!user || user.isAnonymous || !onTitle()) return;
    }
    const { local, stored } = await sync.inspect(user.uid);
    let remoteSlots = stored ? parseSaveText(stored.payload) ?? undefined : null;
    const same = local && local.digest === stored?.digest;
    if (!onTitle() || firebase.currentUser()?.uid !== user.uid) return;
    if (quickBackup && local && (!stored || same)) {
      if (!same) await sync.upload(user.uid, local, null);
      backgroundError = null;
      await saved();
      await notify(same ? "このセーブはバックアップ済みです。" : "クラウドに保存しました。");
      return;
    }
    if (same) await saved();
    if (!onTitle()) return;
    const lines = [
      user.email || "Google アカウントでログイン中",
      summary("この端末", local?.slots ?? null),
      summary("クラウド", remoteSlots),
      cardSession() ? "自動保存先は復旧カードです。Google に切り替えるには同じ進行を Google に保存してください。" : same ? "同期済みです。これからは、ゲームでセーブしたときに送ります。"
        : "読み込むときは、クラウド側の進行を確認してください。送るか読み込むと、これからはゲームでセーブしたときに送ります。",
      ...(!same && backgroundError ? [errorMessage(backgroundError)] : []),
    ];
    const choice = await modal({
      title: "クラウド保存",
      // 横の部品は横の画面の時だけ作る。縦だけの時は、今までの写しが選択肢の画面に出していた本文の文字
      // （段落の文字をそのまま続けた物）を直接渡す（#5702）
      body: () => el("div.cfg", lines.map(text => el("p", { text }))),
      verticalLead: lines.join(""),
      options: [
        ...(local && !same && (!stored || remoteSlots) ? [{ label: "端末のセーブを送る", value: "upload", test: "cloud-save-upload" }] : []),
        ...(remoteSlots && !same && !active ? [{ label: "クラウドから読み込む", value: "restore", test: "cloud-save-restore" }] : []),
        ...(stored?.hasHistory && !active ? [{ label: "前の記録に戻す", value: "history", test: "cloud-save-history" }] : []),
        { label: "ログアウト", value: "logout", test: "cloud-save-logout" },
        { ...close, primary: true },
      ],
    });
    if (firebase.currentUser()?.uid !== user.uid || !onTitle()) return;
    if (choice === "logout") {
      sync.disconnect(user.uid);
      if (!active) clearBackupStatus();
      await firebase.signOut();
    }
    if (choice === "upload") {
      if (stored && !(await modal({
        title: "クラウドのセーブを上書き",
        body: "今の端末の進行で、クラウドにあるセーブを上書きします。",
        options: [{ label: "上書きする", value: true, dismiss: false, test: "cloud-save-confirm-upload" }, { ...close, primary: true }],
      }))) return;
      if (firebase.currentUser()?.uid !== user.uid || !onTitle()) return;
      await sync.upload(user.uid, local, stored);
      backgroundError = null;
      await saved();
      await notify("クラウドに保存しました。");
    }
    if (choice === "history") {
      const full = await firebase.read(user.uid, { history: true });
      if (full?.revision !== stored.revision) throw new Error(CLOUD_SAVE_CONFLICT);
      const { chooseVersion } = await import("./recovery-flow.js");
      if (!onTitle()) return;
      const old = await chooseVersion(full, false);
      if (!old) return;
      remoteSlots = old.slots;
    }
    if (choice === "restore" || choice === "history") {
      if (choice === "restore" && await saveDigest(remoteSlots) !== stored.digest) throw new Error("cloud-save-invalid-remote");
      if (!onTitle()) return;
      const confirmed = await modal({
        title: "クラウドから読み込む",
        body: local ? "この端末の進行を退避し、選んだセーブで置き換えます。"
          : "クラウドのセーブをこの端末に読み込みます。",
        options: [{ label: "読み込む", value: true, dismiss: false, test: "cloud-save-confirm-restore" }, { ...close, primary: true }],
      });
      if (!confirmed) return;
      if (await firebase.revision(user.uid) !== stored.revision) throw new Error(CLOUD_SAVE_CONFLICT);
      const current = await readLocal();
      if (current?.digest !== local?.digest) throw new Error(CLOUD_SAVE_CONFLICT);
      if (firebase.currentUser()?.uid !== user.uid || !onTitle()) return;
      if (!applySlots(remoteSlots)) {
        await notify("この端末にセーブを書き込めませんでした。");
        return;
      }
      try {
        sync.restored(user.uid, stored);
        const pending = pendingBackup(true);
        if ((await readLocal())?.digest === stored.digest) finishBackup(pending.token);
        else if (await sync.autoUpload(user.uid, true)) finishBackup(pending.token);
      } finally { location.reload(); }
    }
  } catch (error) {
    if (error.code !== "auth/popup-closed-by-user") await notify(errorMessage(error));
  } finally {
    opening = false;
    button.disabled = false;
    flushWaiting();
  }
}

// X のブラウザではタイトルに戻る前に閉じられることがある。自動登録はせず、一度だけ案内する。
export async function offerInAppBackup() {
  if (!available() || opening || signedIn() || cardSession()) return;
  const config = await readConfiguration();
  if (!cardApi(config)) {
    toast("X での進行はタイトルの引き継ぎからコピーできます。", { ms: 5000 });
    return;
  }
  const current = () => !document.hidden && !layers.modal.classList.contains("show") && !signedIn() && !cardSession();
  if (!current() || opening) return;
  opening = true;
  const notify = message => toast(message, { ms: 6500 });
  try {
    const { runRecovery } = await import("./recovery-flow.js");
    if (current()) await runRecovery({ action: "offer", config, readLocal, current, notify });
  } catch (error) { notify(errorMessage(error)); }
  finally { opening = false; flushWaiting(); }
}

export async function titleCloudSaveAction() {
  if (!available()) return null;
  const config = await readConfiguration();
  if (!config) return config;
  const open = (button, action) => showCloudSave(config, button, action);
  open.cards = !!cardApi(config);
  return open;
}
