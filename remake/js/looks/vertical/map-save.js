// 縦画面の地図の「セーブ」（#4716 OPF01・2026-12-04 オーナー「一覧はボツにしていいのでその代わりに」）。
// 地図で行き先を選んでいる時に、今の進み具合をAUTOへ書く・前のセーブから読み直す。
// オートセーブは寝て日付が変わる時に入る（core/state.js の useBedtimeSaves）。ここで書けばその日の途中も残せる。
import { escapeHtml } from "./frame.js";
import { modal } from "../../core/ui.js";
import { peekSave, requestResumeOnBoot, saveNow } from "../../core/state.js";
import { saveHeadline } from "../../scenes/saves.js";

let busy = false;

/** 本編の地図で行き先を選んでいる時だけ書ける（移動の途中・地図を離れた後は書かない）。 */
const canSaveHere = () => !!document.querySelector("#screen .map[data-vertical-map]:not(.done), #screen .map:not(.done) .spot-pin") && !document.querySelector("#modal.show");

// 縦画面では小窓の本文が1つの文として写り、空白もまとまる（vertical/menu.js）。折れてほしくない所は語をつなぐ印 U+2060 でつなぐ
// （NBSP は空白としてまとめられる）。「DAY 5」と「前のセーブ：」を途中で折らない。
const glue = (text) => text.replace(/DAY (\d)/g, "DAY\u2060 \u2060$1");
const keep = (word) => [...word].join("\u2060");

/** 前のセーブの章・DAY・昼／夜（セーブは1枠なので、保存した時刻は出さない）。無ければ空文字。 */
const lastSaveText = () => glue(saveHeadline(peekSave()));

// 1行目に決まりごと、2行目に前のセーブ（狭い画面でも「前のセーブ：」の前で折れる長さ）。
function sheetBody(note = "") {
  const last = lastSaveText();
  const lines = ["寝ると自動でセーブします。", last ? `${keep("前のセーブ：")}${last}` : "まだセーブはありません。", note];
  return lines.filter(Boolean).map(escapeHtml).join("<br>");
}

/** 地図の「セーブ」札から開く。セーブ・ロード・閉じる。 */
export async function openMapSave() {
  if (busy || !canSaveHere()) return;
  busy = true;
  try {
    let note = "";
    for (;;) {
      const hasSave = !!lastSaveText();
      const choice = await modal({
        title: "セーブ・ロード",
        body: sheetBody(note),
        className: "map-save",
        options: [
          { label: "セーブする", value: "save", primary: true, test: "map-save-now" },
          { label: "ロードする", value: "load", disabled: !hasSave, test: "map-save-load" },
          { label: "閉じる", value: null, test: "map-save-close" },
        ],
      });
      if (choice === "save") {
        if (!canSaveHere()) return;
        const { saved, conflict } = saveNow();
        if (saved) return; // 「セーブしました」は画面の端に出る（core/autosave-notice.js）
        if (conflict) return; // 別タブの進み具合を読む選択肢は保存層が出している
        note = "セーブできませんでした。端末の空きや、ブラウザの設定（プライベートモードなど）を確かめてください。";
        continue;
      }
      if (choice === "load") {
        const ok = await modal({
          title: "ロードしますか？",
          body: `前のセーブ（${lastSaveText()}）から再開します。セーブしていない進み具合は戻ります。`,
          options: [
            { label: "ロードする", value: true, primary: true, test: "map-load-confirm" },
            { label: "やめる", value: false, test: "map-load-cancel" },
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
