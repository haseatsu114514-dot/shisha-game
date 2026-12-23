// セーブの書き出し／読み込みと、全画面・ホーム画面追加の案内（#2856）。
// iOS のホーム画面アプリは Safari と保存領域が別なので、セーブを文字列／ファイルで持ち運べるようにする。
// 現在の進行を、持ち出し用の外装で累積記録と一緒に包む。
import { parseCastSave } from "../core/legacy-cast-save.js";
import { chapterDay } from "../core/chapter-clock.js";
import { cycleBadgeText } from "../core/cycle-display.js";
import { el } from "../core/util.js";
import { layers, toast, trapModalTab } from "../core/ui.js";
import { backupLabel, cardSession, CLOUD_SAVE_SESSION_KEY, pendingBackup } from "../core/backup-status.js";
import { protectAutoSave, CONFIG_KEY, SAVE_KEY, SAVE_SLOTS, config, peekResumeSaveEntry, readSlot, readSlotRaw, isLoadableSave } from "../core/state.js";
import { exportTransferProgress, parseTransferProgress, mergedTransferProgress } from "../core/transfer-progress.js";
import { portraitOnly } from "../core/portrait-mode.js";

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

/**
 * options: { label, value, primary?, dismiss?, test?, keep?: () => void, disabled?: () => boolean, back? }。keep は閉じずに動かす。
 *          back は、縦のシートで右上の「←」に置く戻るボタン。
 * body: 本文（文字・要素、または要素を作る関数）。
 * sheet: 縦だけの時は横の部品（見出し・本文・ボタン）を作らず、この関数が返す中身の木を縦のシートに描く
 *        （looks/vertical/sheet-mirror.js の formNodes・#5702）。disabled は縦のシートだけが読む（横は呼ぶ側がボタンを切り替える）。
 * inputs: 縦だけの時も箱に入れておく見えない部品（ファイルを選ぶ入力欄）。
 */
function modal({ title, body, sheet = null, inputs = [], options, className = "", focusTest }) {
  return new Promise((resolve) => {
    const previous = document.activeElement;
    const direct = !!sheet && portraitOnly();
    const choose = (o) => { if (o.keep) { o.keep(); return; } close(o.value); };
    const content = direct ? null : typeof body === "function" ? body() : body;
    // 設定の上でも通常のモーダルと同じ絶対位置で中央に置き、案内と操作を横画面内に収める。
    const box = el(`div.modal-box.xfer-box${className ? "." + className : ""}`, {
      role: "dialog", "aria-modal": "true", "aria-label": title,
      style: { position: "absolute", width: "min(92%, 800px)", maxWidth: "none" },
    }, direct ? inputs : [
      el("h3", { text: title }),
      el("div.modal-body", typeof content === "string" ? { text: content } : {}, typeof content === "string" ? [] : [content]),
      el("div.modal-actions", options.map((o) => el(`button.btn.xfer-action${o.primary ? ".primary" : ""}`, {
        type: "button", text: o.label, dataset: { test: o.test || "" },
        onclick: () => choose(o),
      }))),
    ]);
    if (direct) box.verticalSheet = { title, tree: sheet(), actionClass: "xfer-action", focusTest,
      actions: options.map((o) => ({ label: o.label, test: o.test, primary: !!o.primary, back: o.back, disabled: o.disabled, run: () => choose(o) })) };
    const backdrop = el("div.modal-backdrop");
    const layer = layers.modal.classList.contains("show") ? el("div.xfer-layer", [backdrop, box]) : null;
    const nodes = layer ? [layer] : [backdrop, box];
    const top = layer || box;
    const buttons = [...box.querySelectorAll(".modal-actions button")];
    const dismiss = [...options].reverse().find((o) => !o.keep && o.dismiss !== false && !o.primary)
      || options.find((o) => !o.keep && o.dismiss !== false);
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
    const initial = (focusTest && box.querySelector(`button[data-test="${focusTest}"]`))
      || box.querySelector("textarea:not([readonly])") || buttons.find(b => b.classList.contains("primary")) || buttons[0];
    initial?.focus({ preventScroll: true });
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
    const auto = before.find(([key]) => key === SAVE_KEY);
    if (auto && !protectAutoSave(auto[1])) return false;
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

/**
 * 全画面ボタンの中身（文字・検査名・押した時）。出さない場面は null。
 * 縦だけの時の設定は、横のボタンを作らずこの中身から縦のシートに描く（#5702）。文字は押すたび・全画面の切り替えのたびに読み直す。
 */
export function fullscreenAction() {
  const kind = fullscreenEntry();
  if (!kind) return null;
  if (kind === "fullscreen") return { test: "fullscreen", label: () => isFullscreen() ? "全画面を解除" : "全画面",
    run: async () => { await toggleFullscreen(); syncFullscreenButton(); } };
  return { test: "a2hs-help", label: () => "全画面で遊ぶには",
    run: () => modal({ title: "全画面で遊ぶには", className: "xfer-modal",
      body: () => el("div.xfer-help", { dataset: { test: "a2hs-notice" } }, HOME_HELP.map((t) => el("p", { text: t }))),
      sheet: () => paragraphs(HOME_HELP, { test: "a2hs-notice" }),
      options: [{ label: "閉じる", value: true, primary: true }] }) };
}

/** 全画面ボタン（対応端末）／ホーム画面追加の案内ボタン（iPhone）。出さない場面は null */
export function fullscreenButton() {
  const action = fullscreenAction();
  if (!action) return null;
  const btn = el("button.btn.small.xfer-btn", { type: "button", text: action.label(), dataset: { test: action.test }, onclick: () => action.run() });
  if (action.test === "fullscreen") {
    // Esc 等でボタン以外から全画面が切り替わっても、表示名を実状態へ追随させる
    document.addEventListener("fullscreenchange", syncFullscreenButton);
    document.addEventListener("webkitfullscreenchange", syncFullscreenButton);
  }
  return btn;
}

// ---------------------------------------------------------------- 画面

function progressLabel(s) {
  const cycle = cycleBadgeText(s);
  const chapter = Number.isSafeInteger(s.chapter) && s.chapter > 0 ? `第${s.chapter}章・` : "";
  const position = s.phase === "cleared" ? `${chapter}クリア済み` : `${chapter}${chapterDay(s)}日目`;
  return cycle ? `${cycle}・${position}` : position;
}

/** 縦のシートに描く、案内の段落だけの中身（.xfer-help の p を並べた物）。 */
const paragraphs = (lines, { test } = {}) => ({ tag: "div", cls: "xfer-help", test, children: lines.map((text) => ({ tag: "p", text })) });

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
    const lead = asCode ? "引き継ぐセーブを1件選んでください。" : "ファイルに保存するセーブを1件選んでください。";
    const picked = await modal({ title: "書き出すセーブの選択", className: "xfer-modal",
      body: () => el("div.xfer-help", [el("p", { text: lead })]),
      sheet: () => paragraphs([lead]),
      options: [
        ...candidates.map((c, i) => ({ label: `${c.label}　${progressLabel(c.s)}`, value: c, primary: i === 0,
          test: c.key === SAVE_KEY ? "export-pick-auto" : `export-pick-legacy-${c.key}` })),
        { label: "やめる", value: null, test: "export-pick-cancel", back: true },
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
  // 縦だけの時は横の入力欄・案内の行を作らず、案内の文はここに持って縦のシートが読む（#5702）
  const direct = portraitOnly();
  const areaAttrs = { rows: asCode ? 5 : 2, "aria-label": asCode ? "発行した引き継ぎコード" : "バックアップの文字列", spellcheck: "false" };
  const area = direct ? null : transferTextArea({ readonly: true, ...areaAttrs, dataset: { test: "export-text" } }, { large: asCode });
  if (area) {
    area.value = text;
    area.addEventListener("focus", () => area.select());
  }
  const status = direct ? null : el("p.xfer-status", { role: "status", dataset: { test: "export-status" } });
  let said = "";
  const say = (value) => { said = value; if (status) status.textContent = value; };
  const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = el("a", { href: url, download: `suien-save-${stamp}Z.txt` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    say("ダウンロード先に .txt ファイルがあるか確認してください。");
  };
  const fileOption = { label: "ファイルを保存", test: "export-file", primary: !asCode, keep: download };
  const copyOption = { label: asCode ? "コピー" : "文字列をコピー", test: "export-copy", primary: asCode,
    keep: async () => {
      say(await copyText(text, area)
        ? "コピーしました。メモなどに貼り付けて保管してください。"
        : "コピーできませんでした。文字列を長押しし、すべて選択してコピーしてください。");
    } };
  const summary = entry.key === SAVE_KEY ? `${entry.label}　${progressLabel(entry.s)}` : `書き出す枠：${entry.label}（${chapterDay(entry.s)}日目）`;
  const lead = asCode ? "コードをコピーし、移動先で「コピーしたセーブを読み込む」に貼り付けます。"
    : "セーブを .txt で保存するか、文字列をコピーしてください。";
  const missing = skipped.length ? `読み取れなかった枠は含みません：${skipped.join("、")}` : "";
  const note = asCode ? "セーブ・ギャラリー等の共通記録・設定を含みます。コードは他の人に見せないでください。"
    : "セーブ・CG・写真・ルート記録・周回解放を含みます。設定と本文の既読は含みません。";
  await modal({ title: asCode ? "引き継ぎコードの発行" : "セーブの書き出し", focusTest: asCode ? "export-copy" : undefined,
    body: () => el("div.xfer-help", [
      el("p.xfer-summary", { text: summary }),
      el("p", { text: lead }),
      missing ? el("p", { text: missing }) : null,
      area,
      status,
      el("p.xfer-note", { text: note }),
    ]),
    sheet: () => ({ tag: "div", cls: "xfer-help", children: [
      { tag: "p", cls: "xfer-summary", text: summary },
      { tag: "p", text: lead },
      missing && { tag: "p", text: missing },
      { tag: "textarea", cls: `xfer-text${asCode ? " xfer-code" : ""}`, test: "export-text", attrs: areaAttrs, readOnly: true, value: () => text },
      { tag: "p", cls: "xfer-status", role: "status", test: "export-status", text: () => said },
      { tag: "p", cls: "xfer-note", text: note },
    ] }),
    options: [
      ...(asCode ? [copyOption] : [fileOption, copyOption]),
      { label: "閉じる", value: false, test: "export-close", back: true },
    ] });
}

async function openImport({ asCode = false } = {}) {
  // 縦だけの時は横の入力欄・案内の行を作らず、貼った文字・案内・読んでいる間かをここに持って縦のシートが読む（#5702）。
  // ファイルを選ぶ入力欄（見えない）だけは、どちらでも小窓の箱に入れる
  const direct = portraitOnly();
  const areaAttrs = {
    rows: asCode ? 5 : 3, placeholder: asCode ? "引き継ぎコードを貼り付け" : "書き出した文字列を貼り付け",
    "aria-label": asCode ? "読み込む引き継ぎコード" : "読み込むセーブの文字列",
    spellcheck: "false", autocapitalize: "off", autocomplete: "off",
  };
  const area = direct ? null : transferTextArea({ ...areaAttrs, dataset: { test: "import-text" } }, { large: asCode });
  const file = asCode ? null : el("input", { type: "file", accept: ".txt,text/plain", hidden: true, dataset: { test: "import-file" } });
  const status = direct ? null : el("p.xfer-status", { role: "status", dataset: { test: "import-file-status" } });
  let reading = false, revision = 0, open = true, typed = "", said = "";
  const pasted = () => (area ? area.value : typed);
  const paste = (value) => { if (area) area.value = value; else typed = value; };
  const say = (value) => { said = value; if (status) status.textContent = value; };
  const read = (on) => { reading = on; if (area) area.readOnly = on; };
  const syncButton = () => {
    const button = area?.closest(".xfer-box")?.querySelector('[data-test="import-go"]');
    if (button) button.disabled = reading || !area.value.trim();
  };
  const onInput = () => { say(""); syncButton(); };
  area?.addEventListener("input", onInput);
  file?.addEventListener("change", async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.value = ""; // 同じファイルを選び直せるようにする。
    const current = ++revision;
    const active = () => current === revision && (area ? area.isConnected : open);
    paste(""); // ファイルを選んだのに、前に貼った文字列を読み込ませない。
    if (selected.size > MAX_TRANSFER_SIZE) {
      read(false);
      say("ファイルが大きすぎます。ゲームから書き出した .txt ファイルを選んでください。");
      syncButton();
      return;
    }
    read(true);
    say("ファイルを開いています…");
    syncButton();
    try {
      const contents = await selected.text();
      if (active()) {
        paste(contents);
        say(contents.trim() ? "ファイルを開きました。内容を確認してください。" : "ファイルが空です。");
      }
    } catch {
      if (active()) say("ファイルを読めません。もう一度選んでください。");
    } finally {
      if (active()) { read(false); syncButton(); }
    }
  });
  const lead = asCode ? "元の端末でコピーしたコードを先頭から最後まで貼り付けてください。"
    : "保存した .txt ファイルを選ぶか、書き出した文字列を貼り付けてください。";
  const note = "次の画面で読み込むセーブを確認できます。ここではまだ保存されません。";
  const prompt = modal({ title: asCode ? "引き継ぎコードの読み込み" : "セーブの読み込み", focusTest: file ? "import-pick" : undefined,
    body: () => el("div.xfer-help", [
      el("p", { text: lead }),
      file, file ? el("button.btn.small.xfer-btn.xfer-pick", { type: "button", text: "ファイルを選ぶ",
        dataset: { test: "import-pick" }, onclick: () => file.click() }) : null,
      status, area,
      el("p.xfer-note", { text: note }),
    ]),
    sheet: () => ({ tag: "div", cls: "xfer-help", children: [
      { tag: "p", text: lead },
      file && { tag: "button", cls: "btn small xfer-btn xfer-pick", test: "import-pick", text: "ファイルを選ぶ", run: () => file.click() },
      { tag: "p", cls: "xfer-status", role: "status", test: "import-file-status", text: () => said },
      { tag: "textarea", cls: `xfer-text${asCode ? " xfer-code" : ""}`, test: "import-text", attrs: areaAttrs,
        readOnly: () => reading, value: () => typed, input: (value) => { typed = value; onInput(); } },
      { tag: "p", cls: "xfer-note", text: note },
    ] }),
    inputs: file ? [file] : [],
    options: [
      { label: "内容を確認", value: "go", primary: true, test: "import-go", disabled: () => reading || !typed.trim() },
      { label: "やめる", value: false, test: "import-cancel", back: true },
    ] });
  syncButton();
  const choice = await prompt;
  open = false;
  if (choice === "go") return openImportWith(pasted());
}

async function openImportWith(text) {
  const error = body => modal({ title: "読み込めません", body, sheet: () => body, options: [{ label: "閉じる", value: true, primary: true, test: "import-error-ok" }] });
  const candidates = parseSaveTextCandidates(text);
  if (!candidates) return error("セーブが壊れているか、今のバージョンで読めない形式です。ファイルやコードの全文を確認してください。今のセーブはそのままです。");
  // #4776: 旧引っ越しファイルに両枠が入っている時は、AUTO 優先で無言に決めず読み込む側に選ばせる。
  let entry = candidates[0];
  if (candidates.length > 1) {
    const lead = "複数のセーブが含まれています。読み込むセーブを1件選んでください。";
    const picked = await modal({ title: "読み込むセーブの選択", className: "xfer-modal",
      body: () => el("div.xfer-help", [el("p", { text: lead })]),
      sheet: () => paragraphs([lead]),
      options: [
        ...candidates.map((c, i) => ({ label: `${c.sourceLabel}　${progressLabel(c.s)}`, value: c, primary: i === 0,
          test: c.sourceKey === SAVE_KEY ? "import-pick-auto" : `import-pick-legacy-${c.sourceKey}` })),
        { label: "やめる", value: null, test: "import-pick-cancel", back: true },
      ] });
    if (!picked) return;
    entry = picked;
  }
  const slots = [entry];
  if (candidates.progress) slots.progress = candidates.progress;
  if (candidates.config) slots.config = candidates.config;
  const expectedAutoRaw = readSlotRaw(SAVE_KEY);
  const replacing = expectedAutoRaw !== null;
  const old = readSlot(SAVE_KEY);
  const hasDay = Number.isSafeInteger(old?.day);
  // 見出しは本編の章内日。章が変わっても前後関係を比べられるよう、通算日も添える。
  const change = entry.sourceKey !== SAVE_KEY ? `${entry.sourceLabel}：${entry.s.day}日目（通算）`
    : hasDay && old.day !== entry.s.day ? `オートセーブ：${old.day}日目 → ${entry.s.day}日目（通算）` : "";
  const date = new Date(Number.isFinite(entry.s.savedAt) ? entry.s.savedAt : NaN);
  const savedAt = Number.isFinite(date.getTime())
    ? date.toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" }) : "";
  const picking = `読み込むセーブ　${progressLabel(entry.s)}`, stamp = savedAt ? `保存日時　${savedAt}` : "";
  const overwrite = replacing ? `この端末のオートセーブ${hasDay ? `（${progressLabel(old)}）` : ""}を上書きします。残す場合は先にバックアップしてください。`
    : "この端末のオートセーブに保存し、タイトルに戻ります。";
  const merge = slots.config ? "コードに含まれる設定も置き換えます。CG・写真・ルート・周回などの共通記録は今の記録と統合します。"
    : slots.progress ? "CG・写真・ルート・周回の記録は今の記録と統合。設定と本文の既読は変えません。"
      : "旧形式のため、今のCG・ルート・周回記録は変えません。";
  const ok = await modal({ title: "読み込みの確認", className: "xfer-modal", focusTest: "import-abort",
    body: () => el("div.xfer-help", [
      el("p.xfer-summary", [
        el("span", { text: picking }),
        stamp ? el("span.xfer-stamp", { text: stamp }) : null,
      ]),
      change ? el("pre.xfer-slots", { text: change }) : null,
      el("p", { text: overwrite }),
      el("p.xfer-note", { text: merge }),
    ]),
    sheet: () => ({ tag: "div", cls: "xfer-help", children: [
      { tag: "p", cls: "xfer-summary", children: [{ tag: "span", text: picking }, stamp && { tag: "span", cls: "xfer-stamp", text: stamp }] },
      change && { tag: "pre", cls: "xfer-slots", text: change },
      { tag: "p", text: overwrite },
      { tag: "p", cls: "xfer-note", text: merge },
    ] }),
    options: [{ label: replacing ? "上書きして読み込む" : "読み込んで保存", value: true, primary: true, test: "import-confirm" }, { label: "やめる", value: false, test: "import-abort" }] });
  if (!ok) return;
  if (readSlotRaw(SAVE_KEY) !== expectedAutoRaw) return error("オートセーブが更新されたため、上書きしませんでした。もう一度、読み込み内容を確認してください。");
  if (!applySlots(slots)) return error("保存できませんでした。セーブと累積記録の保存状態を確認してください。");
  try {
    if (cardSession() || localStorage.getItem(CLOUD_SAVE_SESSION_KEY) === "1") pendingBackup(true);
  } catch { /* インポートしたセーブは端末に残る */ }
  location.reload();
}

const SAVE_HELP = [
  "同じ配布リンクを同じブラウザーで開けば、自動セーブの続きから遊べます。アカウントは不要です。",
  "Xアプリの中からSafariやChromeに移ると、前のセーブが表示されないことがあります。",
  "移動前に「今のセーブをコピー」。移動先で「コピーしたセーブを読み込む」を選び、貼り付けます。",
  "ファイルは別の「書き出し」と「読み込み」から。シークレットモードを閉じる前やデータを消す前にも控えてください。",
];

/**
 * タイトルの DATA「引き継ぎ&バックアップ」（#4871 オーナー決定 2026-12-06: 設定画面から撤去し、タイトルからだけ使う）。
 * 目的別に2つ: 機種変更などは引き継ぎコード、手元に控えるのはファイルの書き出し／読み込み。
 * コードとファイルの操作はこの小窓に重ねる。オンライン保存だけは閉じてから開く。
 */
export async function openSaveTransfer({ onlineAction, recoveryAction, previousAction, retryAction } = {}) {
  const help = () => modal({ title: "セーブの保存と引っ越し", className: "xfer-modal",
    body: () => el("div.xfer-help", { dataset: { test: "save-storage-guide" } }, SAVE_HELP.map(t => el("p", { text: t }))),
    sheet: () => paragraphs(SAVE_HELP, { test: "save-storage-guide" }),
    options: [{ label: "閉じる", value: true, primary: true }] });
  const entries = listExportableSaveEntries();
  const canExport = entries.length > 0;
  const summary = entries.length > 1 ? `この端末のセーブ　${entries.length}件から選択`
    : canExport ? `${entries[0].label}　${progressLabel(entries[0].s)}`
      : SAVE_SLOTS.some(slot => readSlotRaw(slot.key) !== null) ? "読み取れるセーブがありません" : "この端末にセーブはありません";
  // ボタン: [文字, 検査名, 押した時, 押せない]
  const sections = [
    { test: "save-transfer-code", title: "引き継ぎコード", purpose: "機種変更・データ削除に",
      lead: "元の端末でコピーし、移動先で貼り付けます。設定も引き継げます。", buttons: [
        ["今のセーブをコピー", "transfer-code-issue", () => openExport({ asCode: true }), !canExport],
        ["コピーしたセーブを読み込む", "transfer-code-import", () => openImport({ asCode: true })],
      ] },
    { test: "save-transfer-file", title: "ファイルでバックアップ",
      lead: "セーブと共通記録を .txt ファイルに保存します。設定は含みません。", buttons: [
        ["書き出し", "save-export", () => openExport(), !canExport],
        ["読み込み", "save-import", () => openImport()],
      ] },
  ];
  const helpButton = ["引き継ぎの手順と注意点", "save-transfer-help", help];
  const backup = canExport ? backupLabel() : "";
  const recoveryLead = recoveryAction ? "X で遊ぶ方へ。復旧カードの写真を1枚残すと、その後のセーブも同じ写真から戻せます。" : "";
  const button = ([text, test, onclick, disabled = false]) => el("button.btn.small.xfer-btn", { type: "button", text, dataset: { test }, onclick, disabled });
  const buttonTree = ([text, test, run, disabled = false]) => ({ tag: "button", cls: "btn small xfer-btn", test, text, run, disabled });
  const active = cardSession();
  const choice = await modal({ title: "引き継ぎ&バックアップ", className: "xfer-modal.xfer-handoff-menu", focusTest: "transfer-code-close",
    body: () => el("div.xfer-help.xfer-hub", { dataset: { test: "save-transfer" } }, [
      el("p.xfer-summary", { text: summary, dataset: { test: "save-transfer-summary" } }),
      ...(canExport ? [el("p.xfer-status", { text: backup, dataset: { test: "backup-status" } })] : []),
      ...(recoveryLead ? [el("p.xfer-lead", { text: recoveryLead })] : []),
      ...sections.map((part) => el("div.xfer-section", { dataset: { test: part.test } }, [
        el("h4.cfg-heading", part.purpose ? [part.title, el("span.xfer-purpose", { text: `（${part.purpose}）` })] : part.title),
        el("p.xfer-lead", { text: part.lead }),
        el("span.xfer-btns", part.buttons.map(button)),
      ])),
      button(helpButton),
    ]),
    // 縦のシートの写しは、元の .xfer-status に読み上げの印（role="status"）を付けていた
    sheet: () => ({ tag: "div", cls: "xfer-help xfer-hub", test: "save-transfer", children: [
      { tag: "p", cls: "xfer-summary", test: "save-transfer-summary", children: [{ tag: "span", text: summary },
        canExport && { tag: "span", cls: "xfer-stamp", role: "status", test: "backup-status", text: backup }] },
      recoveryLead && { tag: "p", cls: "xfer-lead", text: recoveryLead },
      ...sections.map((part) => ({ tag: "div", cls: "xfer-section", test: part.test, children: [
        // 使い方と、設定が入るかどうかは、押した先の小窓に出る。ここは目的と操作だけを並べる
        { tag: "h4", cls: "cfg-heading", children: [{ tag: "b", text: part.title }, part.purpose && { tag: "span", cls: "xfer-purpose", text: part.purpose }] },
        { tag: "span", cls: "xfer-btns", row: true, children: part.buttons.map(buttonTree) },
      ] })),
      buttonTree(helpButton),
    ] }),
    options: [
      ...(recoveryAction && canExport ? [{ label: active ? "今すぐバックアップ" : "復旧カードを作る", value: active ? "retry" : "create", test: "card-save" }] : []),
      ...(recoveryAction ? [{ label: "復旧カードから戻す", value: "read", test: "card-read" }] : []),
      ...(retryAction ? [{ label: "オンライン接続を再確認", value: "reload", test: "backup-refresh" }] : []),
      ...(previousAction ? [{ label: "置き換える前の記録", value: "previous", test: "backup-previous" }] : []),
      ...(onlineAction ? [{ label: "オンラインのセーブを確認", value: "online", test: "cloud-save" }] : []),
      { label: "閉じる", value: null, test: "transfer-code-close", back: true },
    ] });
  // クラウド保存はタイトル上に他の小窓がないときだけ開ける。
  if (choice === "reload") return retryAction();
  if (choice === "online") return onlineAction();
  if (choice === "previous") return previousAction();
  if (choice) return recoveryAction(choice);
}

