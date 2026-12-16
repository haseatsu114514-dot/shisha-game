// 復旧カードはプレイヤーが希望した時だけ発行する。Google の認証画面や別ブラウザを経由しない。
import { modal } from "../core/ui.js";
import { backupStatus, cardSession, CLOUD_SAVE_SESSION_KEY, finishBackup, pendingBackup } from "../core/backup-status.js";
import { bindDevice, cardApi, newSecret, uploadCard } from "../core/recovery-client.js";
import { CLOUD_SAVE_CONFLICT, saveDigest } from "../core/cloud-save-sync.js";
import { applySlots, parseSaveText } from "./save-transfer.js";
import { saveHeadline } from "./saves.js";
import { offerRecoveryCard, pickRecoveryCard, showRecoveryCard } from "./recovery-card.js";

const cancel = { label: "やめる", value: null };
const conflict = () => new Error(CLOUD_SAVE_CONFLICT);
const confirm = (title, body, label, test) => modal({
  title, body, options: [{ label, value: true, primary: true, test }, cancel],
});

export async function chooseVersion(stored, includeLatest = true) {
  const versions = [...(includeLatest ? [stored] : []), ...(stored.history || [])];
  const choices = [];
  for (const version of versions) {
    const slots = parseSaveText(version.payload);
    if (!slots || await saveDigest(slots) !== version.digest) continue;
    const save = slots[0].s;
    const label = (version === stored ? "最新　" : "") + saveHeadline(save);
    const sub = new Date(save.savedAt).toLocaleString("ja-JP");
    choices.push({ label, sub, value: { version, slots }, test: "backup-version-" + version.revision });
  }
  if (!choices.length) throw new Error("cloud-save-invalid-remote");
  return modal({ title: "どこから再開しますか？", body: "章・日付と保存した時刻を確認してください。", options: [...choices, cancel] });
}

export async function runRecovery({ action, config, readLocal, current, notify }) {
  const api = cardApi(config);
  const active = cardSession();
  const local = await readLocal();
  const token = backupStatus().token;
  if (!api || !current()) return;
  if (localStorage.getItem(CLOUD_SAVE_SESSION_KEY) === "1" && !active) {
    return notify("Google に接続中です。別の復旧カードを使う場合は、オンラインのセーブを確認してからログアウトしてください。");
  }
  const unchanged = async () => {
    const now = await readLocal();
    if ((!active && localStorage.getItem(CLOUD_SAVE_SESSION_KEY) === "1") || !current() || now?.digest !== local?.digest || token !== backupStatus().token ||
        cardSession()?.device !== active?.device || cardSession()?.revision !== active?.revision) throw conflict();
  };
  if (action === "retry") {
    if (!active || !local) throw conflict();
    await uploadCard(config, active, local, backupStatus().protect);
    if (finishBackup(token)) await notify("復旧カードに最新の進行をバックアップしました。");
    return;
  }
  const device = newSecret();
  if (action === "create" || action === "offer") {
    if (active || !local) throw conflict();
    const accepted = action === "offer" ? await offerRecoveryCard() :
      await confirm("セーブデータを守ろう", "カードを1枚撮影し、保存完了を確認してください。その後もサーバーに進行を自動保存します。カードは他の人に見せないでください。", "復旧カードを作る", "card-confirm-create");
    if (!accepted) return;
    await unchanged();
    const card = newSecret();
    const { payload, digest } = local;
    // 撮影の確認後に発行。キャンセルした場合は保存先も作らない。
    if (!current() || !await showRecoveryCard(card)) return;
    await unchanged();
    const result = await api("create", { card, device, payload, digest }).catch(error => {
      if (error.message.startsWith("recovery-") || error.message.startsWith("cloud-save-")) throw error;
      throw new Error("card-unconfirmed");
    });
    await unchanged();
    bindDevice(config, result, device, digest);
    finishBackup(token);
    await notify("バックアップしました。これからはセーブするたびに同じカードで戻せる進行が更新されます。");
    return;
  }
  const card = await pickRecoveryCard();
  if (!card || !current()) return;
  const stored = await api("read", { card });
  if (!current()) return;
  if (active && active.id !== stored.id) return notify("別のカードに接続中です。今のカードと混ざらないよう、別のブラウザで読み込んでください。");
  const chosen = await chooseVersion(stored);
  if (!chosen || !current()) return;
  const before = local ? "この端末の" + saveHeadline(local.slots[0].s) + "を退避して置き換えます。" : "";
  if (!await confirm("復旧カードで再開", before + "新しいカードを撮影すると、切り替え後は古いカードと以前の端末からの自動保存が無効になります。", "新しいカードを表示", "card-confirm-restore")) return;
  const newCard = newSecret();
  if (!await showRecoveryCard(newCard)) return;
  await unchanged();
  // 新しいカードを手元に残した後にだけ鍵を替える。通信途絶時は新旧どちらかの鍵で再試行できる。
  const result = await api("rotate", { card, revision: stored.revision, device, newCard })
    .catch(() => { throw new Error("card-rotate-unconfirmed"); });
  if (result.id !== stored.id || result.revision !== stored.revision) throw conflict();
  await unchanged();
  if (!applySlots(chosen.slots)) return notify("端末に保存できませんでした。空き容量を確認し、新しいカードでもう一度お試しください。");
  bindDevice(config, result, device, stored.digest);
  const pending = pendingBackup(true);
  const restored = await readLocal();
  if (restored?.digest === stored.digest) finishBackup(pending.token);
  else {
    try {
      await uploadCard(config, cardSession(), restored, true);
      finishBackup(pending.token);
    } catch { /* 復元した進行は端末に残し、次の保存で再送する。 */ }
  }
  location.reload();
}
