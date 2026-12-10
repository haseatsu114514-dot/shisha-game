// セーブの書き出し／読み込みと、全画面・ホーム画面追加の案内（#2856）。
// iOS のホーム画面アプリは Safari と保存領域が別なので、セーブを文字列／ファイルで持ち運べるようにする。
// 現在の進行を、持ち出し用の外装で累積記録と一緒に包む。
import { parseCastSave } from "../core/legacy-cast-save.js";
import { el } from "../core/util.js";
import { layers, toast, trapModalTab } from "../core/ui.js";
import { CONFIG_KEY, SAVE_KEY, SAVE_SLOTS, config, peekResumeSaveEntry, readSlot, readSlotRaw, isLoadableSave } from "../core/state.js";
import { exportTransferProgress, parseTransferProgress, mergedTransferProgress } from "../core/transfer-progress.js";

const PREFIX = "SUIEN-SAVE2:";
const LEGACY_PREFIX = "SUIEN-SAVE1:";
const FORMAT = "suien-save";
// localStorage に入る記録を UTF-8 / Base64 にしても余裕がある上限。巨大な別ファイルを展開しない。
const MAX_TRANSFER_SIZE = 32 * 1024 * 1024;
// 旧版の引っ越し文字列に含まれる枠。端末内のデータは消さず、取り込み対象からだけ外す。
const RETIRED_SLOTS = new Set(["suien_remake_slot2", "suien_remake_slot3"]);

const isToggle = (value) => typeof value === "boolean";
const isVolume = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
const isSpeed = (value) => [1, 2, 3].includes(value);
// 設定画面の値だけを持ち運ぶ。移行用の内部キーやデバッグ設定は含めない。
const TRANSFER_SETTINGS = {
  mute: isToggle,
  bgmVolume: isVolume,
  seVolume: isVolume,
  textSpeed: isSpeed,
  autoSpeed: isSpeed,
  skipSeenOnly: isToggle,
  reduceShake: isToggle,
  shortSeen: isToggle,
  fastDaily: isToggle,
};

function transferSettings(source, { strict = false } = {}) {
  if (!source || typeof source !== "object" || Array.isArray(source)) throw new TypeError("Invalid transfer settings");
  const settings = {};
  for (const [key, valid] of Object.entries(TRANSFER_SETTINGS)) {
    if (!Object.hasOwn(source, key)) continue;
    if (valid(source[key])) settings[key] = source[key];
    else if (strict) throw new TypeError(`Invalid transfer setting: ${key}`);
  }
  return Object.keys(settings).length ? settings : null;
}


// ---------------------------------------------------------------- 重ねて開く小窓
// 設定画面の上、またはタイトルから開く。閉じる時はこの小窓の層だけを外す。

/** options: { label, value, primary?, test?, keep?: () => void }。keep は閉じずに動かす */
function modal({ title, body, options, className = "", focusTest, extraAction }) {
  return new Promise((resolve) => {
    const previous = document.activeElement;
    // 設定の上でも通常のモーダルと同じ絶対位置で中央に置き、案内と操作を横画面内に収める。
    const action = (option) => el(`button.btn.xfer-action${option.primary ? ".primary" : ""}`, {
      type: "button", text: option.label, dataset: { test: option.test || "" },
      onclick: () => { if (option.keep) { option.keep(); return; } close(option.value); },
    });
    const actions = el("div.modal-actions", options.map(action));
    const box = el(`div.modal-box.xfer-box${className ? "." + className : ""}`, {
      role: "dialog", "aria-modal": "true", "aria-label": title,
      style: { position: "absolute", width: "min(92%, 800px)", maxWidth: "none" },
    }, [
      el("h3", { text: title }),
      el("div.modal-body", typeof body === "string" ? { text: body } : {}, typeof body === "string" ? [] : [body]),
      actions,
    ]);
    const backdrop = el("div.modal-backdrop");
    const layer = layers.modal.classList.contains("show") ? el("div.xfer-layer", [backdrop, box]) : null;
    const nodes = layer ? [layer] : [backdrop, box];
    const top = layer || box;
    const buttons = [...box.querySelectorAll(".modal-actions button")];
    const dismiss = [...options].reverse().find((o) => !o.keep && !o.primary) || options.find((o) => !o.keep);
    const onKey = (e) => {
      if (layers.modal.lastElementChild !== top) return;
      if (e.key === "Tab") {
        const sheet = document.querySelector(".vt-sheet-pane:not([hidden])");
        trapModalTab(e, sheet || box);
        e.stopImmediatePropagation();
        return;
      }
      if (e.key !== "Escape") return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (dismiss) close(dismiss.value);
    };
    const close = (value) => {
      window.removeEventListener("keydown", onKey, true);
      for (const node of nodes) node.remove();
      if (!layers.modal.firstElementChild) layers.modal.classList.remove("show");
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      resolve(value);
    };
    window.addEventListener("keydown", onKey, true);
    layers.modal.append(...nodes);
    layers.modal.classList.add("show");
    const initial = buttons.find(b => b.dataset.test === focusTest)
      || box.querySelector("textarea:not([readonly])") || buttons.find(b => b.classList.contains("primary")) || buttons[0];
    initial?.focus({ preventScroll: true });
    extraAction?.then(option => {
      if (option && actions.isConnected) actions.insertBefore(action(option), actions.lastElementChild);
    }).catch(() => {});
  });
}

// ---------------------------------------------------------------- 書き出し／読み込みの中身

const toBase64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const fromBase64 = (b64) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));

function readTransferSlot(raw) {
  try {
    const s = parseCastSave(raw);
    return Number.isSafeInteger(s?.day) && s.day >= 1 && isLoadableSave(s) ? s : null;
  } catch { return null; }
}

/** 現在の進行を1件だけ書き出す（移行前の旧手動セーブにも対応する）。 */
function exportSnapshot(exportedAt = Date.now()) {
  const entry = peekResumeSaveEntry();
  if (!entry) return { text: null, skipped: [] };
  if (!readTransferSlot(entry.raw)) return { text: null, skipped: ["オートセーブ"] };
  return exportSnapshotFor(entry.raw, exportedAt);
}

/** 指定した枠の生データを1件だけ書き出す。 */
function exportSnapshotFor(raw, exportedAt = Date.now(), { includeSettings = false } = {}) {
  const slots = { [SAVE_KEY]: raw };
  const pack = { format: FORMAT, version: 2, exportedAt, slots, progress: exportTransferProgress() };
  if (includeSettings) {
    const settings = transferSettings(config);
    if (settings) pack.config = settings;
  }
  const text = PREFIX + toBase64(JSON.stringify(pack));
  return { text, skipped: [] };
}

/** 端末内にある、今のバージョンで読める枠の一覧（AUTO→旧手動の順、#4776）。
 *  設定の書き出しで、AUTO とは独立に旧手動枠を確認・選択するために使う。 */
export function listExportableSaveEntries() {
  const entries = [];
  for (const slot of SAVE_SLOTS) {
    let raw = null;
    try { raw = localStorage.getItem(slot.key); } catch { raw = null; }
    if (raw === null) continue;
    const s = readTransferSlot(raw);
    if (!s) continue;
    entries.push({ key: slot.key, raw, s, label: slot.label });
  }
  return entries;
}

/** 読めるセーブ枠の書き出し文字列。無ければ null */
export const exportSaveText = () => exportSnapshot().text;

/** 書き出し文字列を検証し、含まれる読める枠を全て返す（AUTO→旧手動の順、#4776）。
 *  壊れていれば null（何も書かない）。各要素は書き込み先が常に AUTO で、
 *  sourceKey／sourceLabel に引っ越し元ファイル内での元の枠を持つ。 */
export function parseSaveTextCandidates(text) {
  try {
    if (typeof text !== "string" || text.length > MAX_TRANSFER_SIZE) return null;
    const t = text.replace(/\s+/g, "");
    const prefix = t.startsWith(PREFIX) ? PREFIX : t.startsWith(LEGACY_PREFIX) ? LEGACY_PREFIX : null;
    if (!prefix) return null;
    const pack = JSON.parse(fromBase64(t.slice(prefix.length)));
    if (!pack || pack.format !== FORMAT || pack.version !== (prefix === PREFIX ? 2 : 1)
      || !pack.slots || typeof pack.slots !== "object" || Array.isArray(pack.slots)) return null;
    const known = new Map(SAVE_SLOTS.map((s) => [s.key, s.label]));
    let auto = null;
    const legacies = [];
    for (const [key, raw] of Object.entries(pack.slots)) {
      if ((!known.has(key) && !RETIRED_SLOTS.has(key)) || typeof raw !== "string") return null;
      if (RETIRED_SLOTS.has(key)) continue;
      const s = readTransferSlot(raw);
      if (!s) return null;
      const entry = { key: SAVE_KEY, raw, s, sourceKey: key, sourceLabel: known.get(key) };
      if (key === SAVE_KEY) auto = entry;
      else legacies.push(entry);
    }
    legacies.sort((a, b) => (b.s.savedAt ?? -Infinity) - (a.s.savedAt ?? -Infinity));
    const entries = [...(auto ? [auto] : []), ...legacies];
    if (!entries.length) return null;
    if (pack.version === 2) {
      entries.progress = parseTransferProgress(pack.progress);
      if (Object.hasOwn(pack, "config")) {
        const settings = transferSettings(pack.config, { strict: true });
        if (settings) entries.config = settings;
      }
    }
    return entries;
  } catch { return null; }
}

/** 書き出し文字列を検証し、書き込む枠を返す。壊れていれば null（何も書かない）。
 *  両枠が読める場合は AUTO を優先する従来の既定で、選択は parseSaveTextCandidates 側で行う。 */
export function parseSaveText(text) {
  const entries = parseSaveTextCandidates(text);
  if (!entries) return null;
  const slots = [entries[0]];
  if (entries.progress) slots.progress = entries.progress;
  if (entries.config) slots.config = entries.config;
  return slots;
}

/** 検証済みの枠を書き込む。途中で失敗したら元に戻す。成功なら true */
export function applySlots(slots) {
  let writes, before;
  try {
    writes = [...slots, ...mergedTransferProgress(slots.progress || {})];
    if (slots.config) {
      const current = localStorage.getItem(CONFIG_KEY);
      let previous;
      try { previous = JSON.parse(current); } catch { /* 壊れた設定は起動時と同じように読み飛ばす。 */ }
      const settings = { ...(previous && typeof previous === "object" && !Array.isArray(previous) ? previous : {}), ...slots.config };
      // loadConfig の旧設定移行で、コードの値を古いキーが上書きしないようにする。
      if (Object.hasOwn(slots.config, "mute")) delete settings.muted;
      if (Object.hasOwn(slots.config, "skipSeenOnly")) settings.skipRangeVersion = 1;
      writes.push({ key: CONFIG_KEY, raw: JSON.stringify(settings) });
    }
    before = writes.map(({ key }) => [key, localStorage.getItem(key)]);
  } catch { return false; } // 読取り・統合・退避の失敗では書込みを始めない。
  const written = [];
  try {
    for (const { key, raw } of writes) { localStorage.setItem(key, raw); written.push(key); }
    return true;
  } catch {
    const originals = new Map(before);
    for (const key of written.reverse()) {
      const old = originals.get(key);
      try { if (old === null) localStorage.removeItem(key); else localStorage.setItem(key, old); } catch { /* 復元も失敗した場合、成功とは表示しない */ }
    }
    return false;
  }
}

// ---------------------------------------------------------------- 全画面／ホーム画面追加

const ua = () => navigator.userAgent || "";
/** iPhone / iPod（iPad は Fullscreen API が使えるので除く） */
export const isIPhone = () => /iPhone|iPod/.test(ua());
export const isStandalone = () => navigator.standalone === true || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
export const canFullscreen = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !isIPhone();
export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

/** 全画面にする。旧版の画面（横画面だけ）を選んでいる時だけ、横向き固定も試みる。失敗は無視する。
 * 縦画面（既定・LK24）では向きを固定しない（縦持ちが基本で、まだ縦にしていない場面だけ横にして遊ぶ・VPO01） */
export async function enterFullscreen() {
  const root = document.documentElement;
  try { await (root.requestFullscreen || root.webkitRequestFullscreen).call(root); } catch { /* 拒否されても遊べる */ }
  if (root.dataset.look === "vertical") return;
  try { await screen.orientation?.lock?.("landscape"); } catch { /* 非対応は無視 */ }
}

/** 全画面を解除する。失敗は無視する */
export async function exitFullscreen() {
  try { await (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); } catch { /* 既に解除済みでも遊べる */ }
}

/** 全画面でなければ入り、全画面なら解除する（#3013: 同じボタンで化／解除の両方） */
export const toggleFullscreen = () => (isFullscreen() ? exitFullscreen() : enterFullscreen());

/** 全画面のボタンを出す場面か。iPhone でホーム画面版を開いているとき・非対応のときは出さない。
 *  全画面中は display-mode が fullscreen に寄って standalone 判定に触れても、解除ボタンは出し続ける */
export const fullscreenEntry = () =>
  isFullscreen() ? "fullscreen" : isStandalone() ? null : canFullscreen() ? "fullscreen" : isIPhone() ? "a2hs" : null;

const HOME_HELP = [
  "ホーム画面に追加すると全画面で遊べます。",
  "Safari の共有ボタン →「ホーム画面に追加」。",
  "Safari のまま遊ぶなら「ぁあ」メニュー →「ツールバーを非表示」（iOS 15 以降）。",
  "iOS の設定 → Safari →「横向きのタブバー」をオフにするとバーが細くなります。",
  "ホーム画面版は Safari と保存場所が別なので、先にここで「書き出し」してから、ホーム画面版で「読み込み」してください。",
];

// 同じハンドラを登録し、いま開いている設定のボタンだけを更新する。
function syncFullscreenButton() {
  const btn = document.querySelector('[data-test="fullscreen"]');
  if (btn) btn.textContent = isFullscreen() ? "全画面を解除" : "全画面";
}

/** 全画面ボタン（対応端末）／ホーム画面追加の案内ボタン（iPhone）。出さない場面は null */
export function fullscreenButton() {
  const kind = fullscreenEntry();
  if (!kind) return null;
  if (kind === "fullscreen") {
    const btn = el("button.btn.small.xfer-btn", { type: "button", text: isFullscreen() ? "全画面を解除" : "全画面", dataset: { test: "fullscreen" },
      onclick: async () => { await toggleFullscreen(); syncFullscreenButton(); } });
    // Esc 等でボタン以外から全画面が切り替わっても、表示名を実状態へ追随させる
    document.addEventListener("fullscreenchange", syncFullscreenButton);
    document.addEventListener("webkitfullscreenchange", syncFullscreenButton);
    return btn;
  }
  return el("button.btn.small.xfer-btn", { type: "button", text: "全画面で遊ぶには", dataset: { test: "a2hs-help" },
    onclick: () => modal({ title: "全画面で遊ぶには", className: "xfer-modal",
      body: el("div.xfer-help", { dataset: { test: "a2hs-notice" } }, HOME_HELP.map((t) => el("p", { text: t }))),
      options: [{ label: "閉じる", value: true, primary: true }] }) });
}

// ---------------------------------------------------------------- 画面

const copyText = async (text, area) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 下の選択コピーへ */ }
  const visibleArea = document.querySelector(".vt-sheet-pane:not([hidden]) textarea.s-xfer-text[readonly]") || area;
  try { visibleArea.focus(); visibleArea.select(); return document.execCommand("copy"); } catch { return false; }
};

const transferTextArea = (attrs, { large = false } = {}) => el(`textarea.xfer-text${large ? ".xfer-code" : ""}`, {
  // 紙テーマでは明るい入力面に濃い文字。他テーマでは設定済みの入力面・文字色を使う。
  style: {
    background: "var(--inner-face, var(--ink-2))",
    borderColor: "var(--inner-edge, var(--panel-edge))",
    ...(attrs.readonly && !large ? { minHeight: "0", height: "88px" } : {}),
    ...(large ? { fontFamily: "monospace", fontSize: "max(24px, 16px / var(--k, 1))", fontWeight: "400" } : {}),
  },
  ...attrs,
});

async function openExport({ asCode = false } = {}) {
  // #4776: AUTO があっても旧手動枠を独立に選べるように、読める枠が複数あれば先に選ばせる。
  let candidates;
  try { candidates = listExportableSaveEntries(); } catch { toast("記録を読み取れないため、書き出せませんでした"); return; }
  if (!candidates.length) {
    let anyRaw = false;
    try { anyRaw = SAVE_SLOTS.some((slot) => localStorage.getItem(slot.key) !== null); } catch { anyRaw = false; }
    toast(anyRaw ? "今のバージョンで読み取れるセーブがありません" : "書き出せるセーブがありません");
    return;
  }
  let entry = candidates[0];
  if (candidates.length > 1) {
    const picked = await modal({ title: "書き出すセーブの選択", className: "xfer-modal",
      body: el("div.xfer-help", [
        el("p", { text: "書き出すセーブを選んでください。選んだ枠だけを書き出します（通常の保存枠は増えません）。" }),
      ]),
      options: [
        ...candidates.map((c, i) => ({ label: `${c.label}：${c.s.day}日目`, value: c, primary: i === 0,
          test: c.key === SAVE_KEY ? "export-pick-auto" : `export-pick-legacy-${c.key}` })),
        { label: "やめる", value: null, test: "export-pick-cancel" },
      ] });
    if (!picked) return;
    entry = picked;
  }
  // AUTO が読めない状態で旧手動枠を書き出す時は、その旨だけ伝える（他の枠の不調は従来どおり伏せる）。
  let autoBroken = false;
  if (entry.key !== SAVE_KEY) {
    try {
      const autoRaw = localStorage.getItem(SAVE_KEY);
      autoBroken = autoRaw !== null && !readTransferSlot(autoRaw);
    } catch { autoBroken = false; }
  }
  return openExportDialog(entry, { skipped: autoBroken ? ["オートセーブ"] : [], asCode });
}

async function openExportDialog(entry, { skipped, asCode }) {
  const now = new Date();
  let snapshot;
  try { snapshot = exportSnapshotFor(entry.raw, now.getTime(), { includeSettings: asCode }); } catch { toast("記録を読み取れないため、書き出せませんでした"); return; }
  const { text } = snapshot;
  if (!text) {
    toast("書き出せるセーブがありません");
    return;
  }
  const area = transferTextArea({
    readonly: true, rows: asCode ? 5 : 2, "aria-label": asCode ? "発行した引き継ぎコード" : "バックアップの文字列",
    spellcheck: "false", dataset: { test: "export-text" },
  }, { large: asCode });
  area.value = text;
  area.addEventListener("focus", () => area.select());
  const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = el("a", { href: url, download: `suien-save-${stamp}Z.txt` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const fileOption = { label: "ファイルを保存", test: "export-file", primary: !asCode, keep: download };
  const copyOption = { label: asCode ? "コピー" : "文字列をコピー", test: "export-copy", primary: asCode,
    keep: async () => { toast(await copyText(text, area) ? "コピーしました" : "コピーできません。表示された文字列を長押しで選んでください"); } };
  await modal({ title: asCode ? "引き継ぎコードの発行" : "セーブの書き出し", focusTest: asCode ? "export-copy" : undefined,
    body: el("div.xfer-help", [
      el("p", { text: asCode ? "今の画面を閉じる前にコードをコピーして、メモなどに保管してください。移動先で「コピーしたセーブを読み込む」を選んで貼り付けます。" : "機種変更やサイトデータの削除に備えて、ファイルを保管してください。" }),
      entry.key !== SAVE_KEY ? el("p", { text: `書き出す枠：${entry.label}（${entry.s.day}日目）` }) : null,
      skipped.length ? el("p", { text: `読み取れなかった枠は含みません：${skipped.join("、")}` }) : null,
      area,
      el("p", { text: asCode ? "発行時点のセーブ・ギャラリー等の共通記録・設定を保存します。"
        : "セーブ枠・既見CG・写真・ルート記録・周回解放を保存します。設定と本文の既読は含みません。" }),
    ]),
    options: [
      ...(asCode ? [copyOption] : [fileOption, copyOption]),
      { label: "閉じる", value: false, test: "export-close" },
    ] });
}

async function openImport({ asCode = false } = {}) {
  const area = transferTextArea({
    rows: asCode ? 5 : 3, placeholder: asCode ? "引き継ぎコードを貼り付け" : "書き出した文字列を貼り付け",
    "aria-label": asCode ? "読み込む引き継ぎコード" : "読み込むセーブの文字列",
    spellcheck: "false", autocapitalize: "off", autocomplete: "off", dataset: { test: "import-text" },
  }, { large: asCode });
  const file = asCode ? null : el("input", { type: "file", accept: ".txt,text/plain", hidden: true, dataset: { test: "import-file" } });
  const status = el("p", { role: "status", dataset: { test: "import-file-status" } });
  let reading = false, revision = 0;
  const syncButton = () => {
    const button = area.closest(".xfer-box")?.querySelector('[data-test="import-go"]');
    if (button) button.disabled = reading || !area.value.trim();
  };
  area.addEventListener("input", () => { status.textContent = ""; syncButton(); });
  file?.addEventListener("change", async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.value = ""; // 同じファイルを選び直せるようにする。
    const current = ++revision;
    const active = () => current === revision && area.isConnected;
    area.value = ""; // ファイルを選んだのに、前に貼った文字列を読み込ませない。
    if (selected.size > MAX_TRANSFER_SIZE) {
      reading = area.readOnly = false;
      status.textContent = "ファイルが大きすぎます。ゲームから書き出した .txt ファイルを選んでください。";
      syncButton();
      return;
    }
    reading = area.readOnly = true;
    status.textContent = "ファイルを開いています…";
    syncButton();
    try {
      const contents = await selected.text();
      if (active()) {
        area.value = contents;
        status.textContent = contents.trim() ? "ファイルを選びました。「読み込む」で内容を確認できます。" : "ファイルが空です。";
      }
    } catch {
      if (active()) status.textContent = "ファイルを読めません。もう一度選んでください。";
    } finally {
      if (active()) { reading = area.readOnly = false; syncButton(); }
    }
  });
  const prompt = modal({ title: asCode ? "引き継ぎコードの読み込み" : "セーブの読み込み", focusTest: file ? "import-pick" : undefined,
    body: el("div.xfer-help", [
      el("p", { text: asCode ? "元のブラウザーでコピーした引き継ぎコードを貼り付けてください。"
        : "保存した .txt ファイルを選ぶか、書き出した文字列を貼り付けてください。" }),
      area, file, status,
    ]),
    options: [
      ...(file ? [{ label: "ファイルを選ぶ", test: "import-pick", keep: () => file.click() }] : []),
      { label: "読み込む", value: "go", primary: true, test: "import-go" },
      { label: "やめる", value: false, test: "import-cancel" },
    ] });
  syncButton();
  const choice = await prompt;
  if (choice === "go") return openImportWith(area.value);
}

async function openImportWith(text) {
  const candidates = parseSaveTextCandidates(text);
  if (!candidates) { await modal({ title: "読み込めません", body: "セーブが壊れているか、今のバージョンで読めない形式です。今のセーブはそのままです。", options: [{ label: "閉じる", value: true, primary: true, test: "import-error-ok" }] }); return; }
  // #4776: 旧引っ越しファイルに両枠が入っている時は、AUTO 優先で無言に決めず読み込む側に選ばせる。
  let entry = candidates[0];
  if (candidates.length > 1) {
    const picked = await modal({ title: "読み込むセーブの選択", className: "xfer-modal",
      body: el("div.xfer-help", [
        el("p", { text: "ファイルに複数のセーブが含まれています。読み込むセーブを選んでください（選ばなかった方は読み込まれません）。" }),
      ]),
      options: [
        ...candidates.map((c, i) => ({ label: `${c.sourceLabel}：${c.s.day}日目`, value: c, primary: i === 0,
          test: c.sourceKey === SAVE_KEY ? "import-pick-auto" : `import-pick-legacy-${c.sourceKey}` })),
        { label: "やめる", value: null, test: "import-pick-cancel" },
      ] });
    if (!picked) return;
    entry = picked;
  }
  const slots = [entry];
  if (candidates.progress) slots.progress = candidates.progress;
  if (candidates.config) slots.config = candidates.config;
  const expectedAutoRaw = readSlotRaw(SAVE_KEY);
  const names = slots.map(({ key, s, sourceKey, sourceLabel }) => {
    if (sourceKey !== SAVE_KEY) return `${sourceLabel}：${s.day}日目`;
    const old = readSlot(key);
    const before = Number.isSafeInteger(old?.day) ? `${old.day}日目 → ` : "";
    return `${SAVE_SLOTS.find(x => x.key === key).label}：${before}${s.day}日目`;
  }).join("\n");
  const backupAdvice = slots.config ? "今のセーブと設定を残したい場合は、先に引き継ぎコードを発行してください。"
    : "今のセーブを残したい場合は、先に書き出してください。";
  const ok = await modal({ title: "読み込みの確認", className: "xfer-modal", focusTest: "import-abort",
    body: el("div.xfer-help", [
      el("p", { text: `現在のオートセーブを置き換え、タイトルに戻ります。${backupAdvice}` }),
      el("pre.xfer-slots", { text: names }),
      el("p", { text: slots.config ? "コードに含まれる設定も置き換えます。CG・写真・ルート・周回などの共通記録は今の記録と統合します。"
        : slots.progress ? "CG・写真・ルート・周回の記録は今の記録と統合。設定と本文の既読は変えません。"
          : "旧形式のため、今のCG・ルート・周回記録は変えません。" }),
    ]),
    options: [{ label: "上書きして読み込む", value: true, primary: true, test: "import-confirm" }, { label: "やめる", value: false, test: "import-abort" }] });
  if (!ok) return;
  if (readSlotRaw(SAVE_KEY) !== expectedAutoRaw) {
    toast("オートセーブが更新されました。もう一度、読み込み内容を確認してください");
    return;
  }
  if (!applySlots(slots)) { toast("保存できませんでした。セーブと累積記録の保存状態を確認してください"); return; }
  location.reload();
}

const SAVE_HELP = [
  "同じ配布リンクを同じブラウザで開くと、自動保存した1プレイ分の続きから遊べます。アカウントは不要です。",
  "たとえば、Xアプリの中で遊んだあと、同じスマホのSafariやChromeでゲームを開くと、前のセーブが表示されないことがあります。別のブラウザーや端末に移る前に、引き継ぎコードをコピーしてください。",
  "元の画面で「引き継ぎコード」→「今のセーブをコピー」。移動先で「コピーしたセーブを読み込む」を選んで貼り付けます。ファイルを使う場合は、別の「書き出し」と「読み込み」から移せます。",
  "シークレットモードを閉じる前やサイトデータを削除する前にも、コードかファイルを控えてください。",
];

/** 引き継ぎコードを発行するか、読み込むかを選ぶ。 */
export async function openSaveTransfer({ onlineAction } = {}) {
  const choice = await modal({ title: "セーブの引き継ぎ", className: "xfer-modal",
    body: el("div.xfer-help", [
      el("p", { text: "ふだんは自動でセーブされます。ここは、別のブラウザーや端末で続きを遊ぶときに使います。" }),
      el("p", { text: "同じスマホでも、Xアプリの中で遊んだあとにSafariやChromeで開くと、前のセーブが見えないことがあります。" }),
      el("p", { text: "今の画面を閉じる前にセーブして「今のセーブをコピー」。移動先で「コピーしたセーブを読み込む」を選び、貼り付けます。" }),
    ]),
    extraAction: onlineAction?.then(open => open ? {
      label: "オンラインのセーブを確認", value: "online", test: "cloud-save",
    } : null),
    options: [
      { label: "今のセーブをコピー", value: "issue", primary: true, test: "transfer-code-issue" },
      { label: "コピーしたセーブを読み込む", value: "import", test: "transfer-code-import" },
      { label: "閉じる", value: null, test: "transfer-code-close" },
    ] });
  if (choice === "issue") return openExport({ asCode: true });
  if (choice === "import") return openImport({ asCode: true });
  if (choice === "online") return (await onlineAction)?.();
}

/** 設定画面に置くバックアップ／読み込み。遊んでいる画面は普段どおり。 */
export function saveTransferRow() {
  const help = () => modal({ title: "セーブの保存と引っ越し", className: "xfer-modal",
    body: el("div.xfer-help", { dataset: { test: "save-storage-guide" } }, SAVE_HELP.map(t => el("p", { text: t }))),
    options: [{ label: "閉じる", value: true, primary: true }] });
  return el("div.cfg-row.xfer-row", { dataset: { test: "save-transfer" } }, [
    el("span", { text: "別の端末へ移す" }),
    el("span.xfer-btns", [
      el("button.btn.small.xfer-btn", { type: "button", text: "書き出し", dataset: { test: "save-export" }, onclick: () => { openExport(); } }),
      el("button.btn.small.xfer-btn", { type: "button", text: "読み込み", dataset: { test: "save-import" }, onclick: () => { openImport(); } }),
      el("button.btn.small.xfer-btn", { type: "button", text: "引き継ぎコード", dataset: { test: "save-transfer-code" }, onclick: openSaveTransfer }),
      el("button.btn.small.xfer-btn.xfer-q", { type: "button", text: "？", "aria-label": "セーブの保存と引っ越しの説明", dataset: { test: "save-transfer-help" }, onclick: help }),
    ]),
  ]);
}

