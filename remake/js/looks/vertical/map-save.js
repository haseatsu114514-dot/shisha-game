// 縦画面の地図の「セーブ」（#4716 OPF01・2026-12-04 オーナー「一覧はボツにしていいのでその代わりに」）。
// 地図で行き先を選んでいる時に、今の進み具合をAUTOへ書く・前のセーブから読み直す。
// オートセーブは寝て日付が変わる時に入る（core/state.js の useBedtimeSaves）。ここで書けばその日の途中も残せる。
import { el } from "../../core/util.js";
import { levelTrial } from "../../core/growth-mode.js";
import { modal, toast } from "../../core/ui.js";
import { peekSave, requestResumeOnBoot, saveNow } from "../../core/state.js";
import { saveHeadline } from "../../scenes/saves.js";

let busy = false;

/** 本編の地図で行き先を選んでいる時だけ書ける（移動の途中・地図を離れた後は書かない）。 */
const canSaveHere = () => !!document.querySelector("#screen .map[data-vertical-map]:not(.done), #screen .map:not(.done) .spot-pin") && !document.querySelector("#modal.show");

// 同じ本文を縦専用・従来の描画経路の両方で使う。周回バッジ付きの長い日付でも DAY と番号を離さない。
function savePoint(last) {
  return el("strong.vt-save-point", { text: last.replace(/DAY (\d)/g, "DAY\u00a0$1") });
}

function savePrompt(last, note) {
  return el("span", [
    note ? el("strong.vt-save-error", { text: note }) : "寝ると自動でセーブします。", el("br"),
    last ? el("span", ["前のセーブ：", savePoint(last)]) : "まだセーブはありません。",
  ]);
}

function loadPrompt(last) {
  return el("span", [
    savePoint(last), "から再開します。",
    el("span.vt-save-warning", { text: "セーブ後の進行は失われます。" }),
  ]);
}

/** 地図の「セーブ」札から開く。セーブ・ロード・閉じる。 */
export async function openMapSave() {
  if (busy || !canSaveHere()) return;
  if (levelTrial()) return toast("育成の試遊中はセーブ・ロードできません。");
  busy = true;
  try {
    let note = "";
    for (;;) {
      const last = saveHeadline(peekSave());
      const summary = () => savePrompt(last, note);
      const choice = await modal({
        title: "セーブ・ロード",
        body: summary, verticalLead: summary,
        className: "map-save",
        options: [
          { label: "セーブする", value: "save", primary: true, verticalIcon: "save", test: "map-save-now" },
          { label: "ロードする", value: "load", disabled: !last, verticalIcon: "log", test: "map-save-load" },
          { label: "閉じる", value: null, verticalIcon: "back", test: "map-save-close" },
        ],
      });
      if (choice === "save") {
        if (!canSaveHere()) return;
        const { saved, conflict } = saveNow();
        if (saved) return; // 「セーブしました」は画面の端に出る（core/autosave-notice.js）
        if (conflict) return; // 別タブの進み具合を読む選択肢は保存層が出している
        note = "セーブできませんでした。空き容量とプライベートモードの設定を確認してください。";
        continue;
      }
      if (choice === "load") {
        const point = saveHeadline(peekSave());
        const resume = () => loadPrompt(point);
        const ok = await modal({
          title: "ロードしますか？",
          body: resume, verticalLead: resume,
          options: [
            { label: "ロードする", value: true, primary: true, verticalIcon: "log", test: "map-load-confirm" },
            { label: "やめる", value: false, verticalIcon: "back", test: "map-load-cancel" },
          ],
        });
        if (!ok) continue;
        requestResumeOnBoot();
        location.reload();
        return;
      }
      return;
    }
  } finally { busy = false; }
}
