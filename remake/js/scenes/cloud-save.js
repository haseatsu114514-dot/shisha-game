import { el } from "../core/util.js";
import { on } from "../core/bus.js";
import { CLOUD_SAVE_SESSION_KEY, layers, modal, toast } from "../core/ui.js";
import { chapterDay } from "../core/chapter-clock.js";
import { anySlotSaved } from "../core/state.js";
import { applySlots, exportSaveText, parseSaveText } from "./save-transfer.js";
import { CLOUD_SAVE_CONFLICT, CLOUD_SAVE_TOO_LARGE, createCloudSaveSync, saveDigest } from "../core/cloud-save-sync.js";

const SYNC_INTERVAL = 60_000;
const TRANSFER_NOTICE_KEY = "suien_save_transfer_notice";
const GAME_ROOT = new URL("../../", import.meta.url);
const close = { label: "閉じる", value: null };
let configuration;
let connection;
let opening = false;
let uploading = false;
let paused = false;
let guestBackupRequested = false;

function available() {
  try {
    const gamePage = [GAME_ROOT.pathname, `${GAME_ROOT.pathname}index.html`].includes(location.pathname);
    return gamePage && !!crypto.subtle && !new URLSearchParams(location.search).has("trial")
      && localStorage.getItem("suien_debug") !== "1";
  } catch { return false; }
}

function readConfiguration() {
  configuration ??= fetch(new URL("cloud-save-config.json", GAME_ROOT), { cache: "no-store" })
    .then(response => response.ok ? response.json() : null)
    .then(config => ["apiKey", "authDomain", "projectId", "appId"].every(key =>
      typeof config?.[key] === "string" && config[key].trim()) ? config : null)
    .catch(() => {
      configuration = null;
      return null;
    });
  return configuration;
}

async function uploadAfterSave() {
  if (!available() || !navigator.onLine) return;
  const config = await readConfiguration();
  if (config?.guestBackup !== true) return;
  const { autoUpload } = await connect(config);
  await autoUpload();
}

export async function afterLocalSave() {
  if (!available()) return;
  const firstSave = !guestBackupRequested;
  if (firstSave) {
    guestBackupRequested = true;
    window.addEventListener("online", () => { void uploadAfterSave().catch(() => {}); });
    try {
      if (!localStorage.getItem(TRANSFER_NOTICE_KEY)) {
        localStorage.setItem(TRANSFER_NOTICE_KEY, "1");
        toast("ブラウザーや端末を替える前に、タイトルの「引き継ぎ＆バックアップ」でコードをコピーできます。", { ms: 6500 });
      }
    } catch { /* 引き継ぎの説明は設定からも確認できる。 */ }
  }
  if (firstSave || !connection) await uploadAfterSave();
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
    const autoUpload = async () => {
      if (paused || opening || uploading || !available() || !navigator.onLine) return;
      uploading = true;
      try {
        if (!firebase.currentUser() && config.guestBackup === true && guestBackupRequested && anySlotSaved()) {
          await firebase.signInAsGuest();
        }
        const user = firebase.currentUser();
        if (!user) return;
        if (user.isAnonymous) {
          if (config.guestBackup === true && await sync.autoUploadGuest(user.uid)) {
            toast("ゲストのセーブをクラウドに保存しました", { kind: "good" });
          }
        } else {
          await sync.autoUpload(user.uid);
        }
      } catch (error) {
        paused = [CLOUD_SAVE_CONFLICT, CLOUD_SAVE_TOO_LARGE].includes(error.message)
          || error.code === "auth/operation-not-allowed";
        if (paused && error.code !== "auth/operation-not-allowed") toast(errorMessage(error), { kind: "warn" });
      } finally { uploading = false; }
    };
    firebase.onUser(user => {
      try {
        if (user) localStorage.setItem(CLOUD_SAVE_SESSION_KEY, "1");
        else localStorage.removeItem(CLOUD_SAVE_SESSION_KEY);
      } catch { /* ログインは現在のタブで使える。 */ }
      paused = false;
      void autoUpload();
    });
    setInterval(autoUpload, SYNC_INTERVAL);
    on("manual-saved", autoUpload);
    window.addEventListener("online", autoUpload);
    window.addEventListener("focus", autoUpload);
    return { firebase, sync, autoUpload };
  }).catch(error => {
    connection = null;
    throw error;
  });
  return connection;
}

export async function resumeCloudSave() {
  if (!available()) return;
  const config = await readConfiguration();
  if (config) await connect(config);
}

function errorMessage(error) {
  if (error.message === CLOUD_SAVE_CONFLICT) return "セーブが更新されています。タイトルの「クラウド保存」から、残すデータを選んでください。";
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

async function showCloudSave(config, button) {
  if (opening) return;
  if (uploading) {
    toast("クラウド保存を確認中です。少し待ってから開いてください。");
    return;
  }
  opening = true;
  button.disabled = true;
  const onTitle = () => button.isConnected && document.body.dataset.screen === "title"
    && !layers.modal.classList.contains("show") && !layers.wipe?.classList.contains("cover");
  try {
    toast("クラウド保存を確認しています…");
    const { firebase, sync } = await connect(config);
    if (!onTitle()) return;
    let user = firebase.currentUser();
    let quickBackup = false;
    if (!user || user.isAnonymous) {
      const guestUid = user?.uid;
      const hasLocalSave = anySlotSaved();
      const login = await modal({
        title: "クラウド保存",
        body: guestUid
          ? "ゲストで遊んでいます。ブラウザーを替える前に引き継ぎコードを控えるか、復元に使うGoogleアカウントを連携できます。"
          : "Google アカウントでログインすると、進行をクラウドに保存し、別の端末から読み込めます。",
        options: [
          ...(hasLocalSave || guestUid ? [{ label: guestUid ? "Googleアカウントを連携" : "Googleでバックアップ", value: "backup", primary: true, test: "cloud-save-backup" }] : []),
          guestUid ? { label: "ゲストの保存を確認", value: "guest", test: "cloud-save-guest" }
            : { label: hasLocalSave ? "ログインして確認" : "Google でログイン", value: "login", primary: !hasLocalSave, test: "cloud-save-login" },
          close,
        ],
      });
      if (!login || !onTitle() || firebase.currentUser()?.uid !== guestUid) return;
      if (login !== "guest") {
        quickBackup = login === "backup";
        await firebase.signIn();
        user = firebase.currentUser();
        if (guestUid && user && guestUid !== user.uid) sync.disconnect(user.uid);
        if (!user || !onTitle()) return;
      }
    }
    const { local, stored } = await sync.inspect(user.uid);
    const remoteSlots = stored ? parseSaveText(stored.payload) ?? undefined : null;
    const same = local && local.digest === stored?.digest;
    if (!onTitle() || firebase.currentUser()?.uid !== user.uid) return;
    if (quickBackup && local && (!stored || same)) {
      if (!same) await sync.upload(user.uid, local, null);
      paused = false;
      toast(same ? "このセーブはバックアップ済みです" : "クラウドに保存しました", { kind: "good" });
      return;
    }
    const choice = await modal({
      title: "クラウド保存",
      body: el("div.cfg", [
        el("p", { text: user.email || "Google アカウントでログイン中" }),
        el("p", { text: summary("この端末", local?.slots ?? null) }),
        el("p", { text: summary("クラウド", remoteSlots) }),
        el("p", { text: same ? "同期済みです。以後のセーブはプレイ中に順次送信します。"
          : "読み込むときは、クラウド側の進行を確認してください。保存に成功した端末は以後自動で送信します。" }),
      ]),
      options: [
        ...(local && !same && (!stored || remoteSlots) ? [{ label: "端末のセーブを送る", value: "upload", test: "cloud-save-upload" }] : []),
        ...(remoteSlots && !same ? [{ label: "クラウドから読み込む", value: "restore", test: "cloud-save-restore" }] : []),
        ...(!user.isAnonymous ? [{ label: "ログアウト", value: "logout", test: "cloud-save-logout" }] : []),
        { ...close, primary: true },
      ],
    });
    if (firebase.currentUser()?.uid !== user.uid || !onTitle()) return;
    if (choice === "logout") {
      sync.disconnect(user.uid);
      await firebase.signOut();
    }
    if (choice === "upload") {
      if (stored && !(await modal({
        title: "クラウドのセーブを上書き",
        body: "今の端末の進行で、クラウドにあるセーブを上書きします。",
        options: [{ label: "上書きする", value: true, test: "cloud-save-confirm-upload" }, { ...close, primary: true }],
      }))) return;
      if (firebase.currentUser()?.uid !== user.uid || !onTitle()) return;
      await sync.upload(user.uid, local, stored);
      paused = false;
      toast("クラウドに保存しました", { kind: "good" });
    }
    if (choice === "restore") {
      if (await saveDigest(remoteSlots) !== stored.digest) throw new Error("cloud-save-invalid-remote");
      if (!onTitle()) return;
      const confirmed = await modal({
        title: "クラウドから読み込む",
        body: local ? "この端末の進行をクラウドのセーブで置き換えます。残しておきたい場合は、先に引き継ぎ画面から書き出してください。"
          : "クラウドのセーブをこの端末に読み込みます。",
        options: [{ label: "読み込む", value: true, test: "cloud-save-confirm-restore" }, { ...close, primary: true }],
      });
      if (!confirmed) return;
      const current = await readLocal();
      if (current?.digest !== local?.digest) throw new Error(CLOUD_SAVE_CONFLICT);
      if (firebase.currentUser()?.uid !== user.uid || !onTitle()) return;
      if (!applySlots(remoteSlots)) {
        toast("この端末にセーブを書き込めませんでした", { kind: "warn" });
        return;
      }
      try { sync.restored(user.uid, stored); } finally { location.reload(); }
    }
  } catch (error) {
    if (error.code !== "auth/popup-closed-by-user") toast(errorMessage(error), { kind: "warn" });
  } finally {
    opening = false;
    button.disabled = false;
  }
}

export async function mountCloudSave(title) {
  if (!available()) return;
  const config = await readConfiguration();
  if (!config || !title?.isConnected || document.body.dataset.screen !== "title") return;
  const button = el("button.btn.small", {
    type: "button", text: "クラウド保存", dataset: { test: "cloud-save" },
    style: {
      position: "absolute", top: "16px", right: "calc(16px + var(--stage-safe-r, 0px))", zIndex: "5",
      minHeight: "calc(40px / var(--k, 1))", fontSize: "max(16px, calc(12px / var(--k, 1)))",
    },
    onclick: () => { void showCloudSave(config, button); },
  });
  title.append(button);
}
