// デバッグ用のココタンスロット試遊（remake/js/daily/reel.js の受け皿）。
// 本編と同じ mountReel / onAction(spinReel) / openNote / force を、使い捨ての state 上で動かす。
// セーブ・実績・ギャラリー進捗には一切触れず、閉じると状態を破棄して元の state へ戻す。
import { el } from "../core/util.js";
import { layers } from "../core/ui.js";
import { newState, enterEphemeralState } from "../core/state.js";
import { SE } from "../core/audio.js";
import { mountReel, onAction as spinReel, openNote, reelsIdle, noteSummary, force as forceReel } from "../daily/reel.js";

const STYLE = `
.dbg-reel-screen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;
  padding:28px 40px 26px;background:radial-gradient(ellipse at 50% 44%,#2a1f3d 0%,#120d1d 70%,#0a0712 100%);color:#f4ede0;font-family:var(--font)}
.dbg-reel-head{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.dbg-reel-head h2{margin:0;font-size:28px;letter-spacing:.06em;color:var(--gold-hi)}
.dbg-reel-sub{margin:0;font-size:14px;color:var(--text-dim)}
.dbg-reel-stats{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin-top:4px;padding:6px 16px;border-radius:999px;
  border:1px solid var(--panel-edge);background:rgba(16,12,28,.75);font-size:15px;font-variant-numeric:tabular-nums}
.dbg-reel-stage{position:relative;flex:1 1 auto;width:100%;display:grid;place-items:center;min-height:0}
.dbg-reel-cabinet{position:relative;display:grid;place-items:center;transform:scale(1.75);transform-origin:center center}
.dbg-reel-cabinet > .reel-widget{position:relative;left:auto;bottom:auto;scale:none !important}
.dbg-reel-controls{display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:960px}
.dbg-reel-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px}
.dbg-reel-row .btn{min-width:0;align-items:center}
.dbg-reel-row label{display:inline-flex;align-items:center;gap:8px;font-size:15px;color:var(--text-dim)}
.dbg-reel-row select{padding:6px 10px;border:1px solid var(--panel-edge);border-radius:6px;background:#1e1630;color:#f4ede0}
.dbg-reel-preview-label{font-size:14px;color:var(--text-dim)}
/* 縦画面: 本編の夜のスロットと同じ縦の舞台（幅640）に載り、筐体も本編と同じ 3.15 倍で見せる（look-vertical-live.css の .reel-night .reel-widget）。 */
/* 下は左下の「DBG」ボタン（画面の約44px）に操作の行が隠れないよう空ける。 */
#stage[data-portrait-scene="reel"] .dbg-reel-screen{padding:max(28px,env(safe-area-inset-top)) 20px calc(80px + env(safe-area-inset-bottom));overflow-y:auto;overscroll-behavior:contain}
/* 拡大（scale）は場所を取らないので、拡大後の筐体（140×3.15）と、はみ出す翼・台座の分を空ける。収まらない小さな画面では縦に送る。 */
#stage[data-portrait-scene="reel"] :is(.dbg-reel-head,.dbg-reel-controls){flex:0 0 auto}
#stage[data-portrait-scene="reel"] .dbg-reel-stage{flex:1 0 auto;min-height:520px}
#stage[data-portrait-scene="reel"] .dbg-reel-head h2{font-size:30px}
#stage[data-portrait-scene="reel"] :is(.dbg-reel-sub,.dbg-reel-stats,.dbg-reel-row label,.dbg-reel-preview-label){font-size:18px}
#stage[data-portrait-scene="reel"] .dbg-reel-cabinet{transform:none}
#stage[data-portrait-scene="reel"] .dbg-reel-cabinet > .reel-widget{scale:3.15 !important;transform-origin:center}
/* 当たりのカットインは本編と同じく筐体ごと前に出るので、その間は試遊の筐体を隠す（本編の .reel-night:has(~ .reel-cutin) と同じ）。 */
#stage[data-portrait-scene="reel"]:has(#fx > .reel-cutin) .dbg-reel-cabinet{visibility:hidden}
`;

const PREVIEWS = [
  { id: "big-after", label: "BIG（後告知）", role: "big", variant: "after" },
  { id: "big-before", label: "BIG（先告知）", role: "big", variant: "before" },
  { id: "reg", label: "REG", role: "reg", variant: "after" },
  { id: "rare", label: "プレミア", role: "rare", variant: "after" },
  { id: "freeze", label: "フリーズ", role: "freeze", variant: "after" },
];

function createReelState() {
  const s = newState();
  s.chapter = 1;
  s.phase = "daily";
  s.day = 3;
  s.slot = 0;
  s.reel.installed = true;
  s.reel.introDone = true;
  s.reel.settingGuideDone = true;
  s.flags.pakki_app_installed = true;
  return s;
}

export async function openDebugReel(host, signal) {
  if (signal?.aborted) return;
  let temp = createReelState();
  let restoreState = enterEphemeralState(temp);
  let closed = false;
  let spinning = false;

  const clearTransientUi = () => {
    SE.stopSlotMusic?.();
    layers.fx?.querySelectorAll(".reel-cutin, .rw-growth, .reel-night").forEach(node => node.remove());
    layers.modal?.querySelector('[data-test="reel-note-close"]')?.click();
    const modalReel = layers.modal?.querySelector(".reel-note, .reel-intro");
    if (modalReel) {
      modalReel.remove();
      if (!layers.modal.childElementCount) layers.modal.classList.remove("show");
    }
  };

  let resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });
  const cleanup = () => {
    if (closed) return;
    closed = true;
    signal?.removeEventListener("abort", cleanup);
    restoreState();
    clearTransientUi();
    host.replaceChildren();
    resolveDone();
  };
  signal?.addEventListener("abort", cleanup, { once: true });

  await reelsIdle();
  if (closed || signal?.aborted) { cleanup(); return; }

  const statsEl = el("div.dbg-reel-stats", { dataset: { test: "debug-reel-stats" } });
  const cabinet = el("div.dbg-reel-cabinet", { dataset: { test: "debug-reel-cabinet" } });

  const isAnimating = () => spinning
    || !!cabinet.querySelector(".rw-strip.spinning")
    || !!layers.fx?.querySelector(".reel-cutin")
    || !!layers.modal?.querySelector(".reel-note, .reel-intro");

  const syncStatus = () => {
    const s = noteSummary(temp.reel);
    const settingText = temp.reel.setting ? `設定${temp.reel.setting}` : "設定（初回抽選）";
    statsEl.textContent = `総回転 ${s.spins}G ／ ${settingText} ／ 現在ハマり ${s.current}G ／ BIG ${s.big} ／ REG ${s.reg}`;
    if (temp.reel.setting) settingSelect.value = String(temp.reel.setting);
  };

  const actionButtons = [];
  const syncButtons = () => {
    for (const btn of actionButtons) btn.disabled = spinning;
  };

  const runSpins = async (count) => {
    if (closed || isAnimating()) return;
    spinning = true;
    syncButtons();
    try {
      for (let i = 0; i < count; i++) spinReel({ spent: 10 });
      cabinet.replaceChildren();
      await mountReel(cabinet, { delay: 0 });
    } finally {
      spinning = false;
      if (!closed) {
        syncButtons();
        syncStatus();
      }
    }
  };

  const spinOneBtn = el("button.btn.primary", {
    type: "button", text: "1回転まわす", dataset: { test: "debug-reel-spin" },
    onclick: () => runSpins(1),
  });
  const spinFiveBtn = el("button.btn", {
    type: "button", text: "5回転まわす", dataset: { test: "debug-reel-spin-5" },
    onclick: () => runSpins(5),
  });
  const noteBtn = el("button.btn", {
    type: "button", text: "スロットノート", dataset: { test: "debug-reel-note" },
    onclick: () => { if (!closed && !isAnimating()) openNote(); },
  });
  const settingSelect = el("select", { dataset: { test: "debug-reel-setting" }, "aria-label": "設定" },
    [1, 2, 3, 4, 5, 6].map(n => el("option", { value: String(n), text: `設定${n}` })));
  settingSelect.value = "3";
  const applySettingBtn = el("button.btn.small", {
    type: "button", text: "設定変更を適用", dataset: { test: "debug-reel-apply-setting" },
    onclick: async () => {
      if (closed || isAnimating()) return;
      spinning = true;
      syncButtons();
      try {
        temp.reel.setting = Number(settingSelect.value) || 3;
        temp.reel.settingDraws = (temp.reel.settingDraws || 0) + 1;
        temp.reel.settingSince = { chapter: temp.chapter, day: temp.day };
        temp.reel.settingNotice = "kannon";
        temp.reel.resetNext = true;
        cabinet.replaceChildren();
        await mountReel(cabinet, { delay: 0 });
      } finally {
        spinning = false;
        if (!closed) {
          syncButtons();
          syncStatus();
        }
      }
    },
  });
  const resetBtn = el("button.btn.small", {
    type: "button", text: "台をリセット", dataset: { test: "debug-reel-reset" },
    onclick: async () => {
      if (closed || isAnimating()) return;
      SE.click?.();
      clearTransientUi();
      restoreState();
      temp = createReelState();
      restoreState = enterEphemeralState(temp);
      cabinet.replaceChildren();
      await mountReel(cabinet, { delay: 0 });
      if (!closed) syncStatus();
    },
  });
  const previewButtons = PREVIEWS.map(p => el("button.btn.small", {
    type: "button", text: p.label, dataset: { test: `debug-reel-preview-${p.id}` },
    onclick: () => {
      if (closed || isAnimating()) return;
      forceReel(p.role, p.variant);
    },
  }));
  actionButtons.push(spinOneBtn, spinFiveBtn, noteBtn, applySettingBtn, resetBtn, ...previewButtons);

  // 縦画面では本編の夜のスロットと同じ場面（reel）として縦の舞台に載せる（looks/vertical/live-stage.js）。
  const screen = el("section.dbg-reel-screen", { dataset: { test: "debug-reel-screen", portraitLive: "reel" }, "aria-label": "ココタンスロット（デバッグ試遊）" }, [
    el("header.dbg-reel-head", [
      el("h2", { text: "MOKUMOKUココタン（デバッグ試遊）" }),
      el("p.dbg-reel-sub", { text: "使い捨ての状態で動作します。本編の状態・セーブには触れず、閉じると破棄されます。" }),
      statsEl,
    ]),
    el("div.dbg-reel-stage", [cabinet]),
    el("div.dbg-reel-controls", [
      el("div.dbg-reel-row", [spinOneBtn, spinFiveBtn, noteBtn, resetBtn]),
      el("div.dbg-reel-row", [
        el("label", [el("span", { text: "設定変更:" }), settingSelect]),
        applySettingBtn,
      ]),
      el("div.dbg-reel-row", [
        el("span.dbg-reel-preview-label", { text: "演出プレビュー:" }),
        ...previewButtons,
      ]),
    ]),
  ]);

  host.replaceChildren(el("style", { text: STYLE }), screen);
  await mountReel(cabinet, { delay: 0 });
  if (closed || signal?.aborted) { cleanup(); return; }
  syncStatus();
  return done;
}
