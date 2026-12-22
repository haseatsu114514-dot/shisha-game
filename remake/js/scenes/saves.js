// タイトルからの再開と、ゲーム中にタイトルへ戻るときの保存。
import { modal } from "../core/ui.js";
import { SCHEMA, autoSaveResult, loadFromSlot, peekResumeSaveEntry } from "../core/state.js";
import { cycleBadgeText } from "../core/cycle-display.js";
import { chapterDayTitle } from "../core/chapter-clock.js";

/** タイトルの「つづきから」に添える章・日付・時間帯。 */
export function saveHeadline(data) {
  if (!data?.day || (Number(data.schema) || 0) > SCHEMA) return "";
  const badge = cycleBadgeText(data);
  const time = data.phase === "daily" ? (data.slot >= 1 ? "・夜" : "・昼") : "";
  return `${badge ? badge + "・" : ""}第${data.chapter || 1}章　${chapterDayTitle(data)}${time}`;
}

/** 保存できる場面では、AUTOへの保存成功か明示的な破棄を待ってから場面を終了する。
 *  保存できない場面では、最後のセーブ以降が残らないことを一度だけ確かめてから戻る（#4871）。 */
export async function returnToTitle({ current, leave, canSave = () => true }) {
  if (!canSave()) {
    const choice = await modal({
      title: "タイトルへ戻りますか？",
      body: "いまはセーブできない場面です。戻ると、最後にセーブしたところから再開します。",
      // 縦画面のカーソルは先頭に乗るので、離れない「残る」を先に置く。Escapeでも残る
      options: [
        { label: "残る", value: "stay", primary: true, test: "title-leave-stay" },
        { label: "タイトルへ戻る", value: "leave", test: "title-leave-confirm" },
      ],
    });
    if (choice !== "leave" || !current()) return;
  } else {
    for (;;) {
      const { saved, conflict } = autoSaveResult({ force: true }); // 寝る時のオートセーブでも、離れる時はその場で書く
      if (saved) break;
      if (conflict) return; // 保存層から別タブの進行を読む選択肢を表示済み。
      const choice = await modal({
        title: "オートセーブできませんでした",
        body: "保存せずにタイトルへ戻ると、前回の保存以降の進行は失われます。",
        options: [
          { label: "再試行", value: "retry", primary: true },
          { label: "保存せず離れる", value: "discard" },
          { label: "残る", value: "stay" }, // Escapeでも残る
        ],
      });
      if (!current()) return;
      if (choice === "discard") break;
      if (choice !== "retry" || !canSave()) return;
    }
  }
  leave();
  location.reload();
}

/** 「つづきから」は表示していた進行だけを読む。保存が変わっていたらタイトルの表示を更新する。 */
export async function loadWithRecovery({ initialSlot, beforeLoad }) {
  if (!initialSlot || !await beforeLoad()) return false;
  if (loadFromSlot(initialSlot.key, { expectedRaw: initialSlot.raw, expectedAutoRaw: initialSlot.autoRaw })) return true;
  const latest = peekResumeSaveEntry();
  const changed = latest?.key !== initialSlot.key || latest.raw !== initialSlot.raw;
  const future = Number(initialSlot.data?.schema) > SCHEMA;
  await modal({
    title: "つづきから再開できませんでした",
    body: changed ? "オートセーブが更新されました。表示を確認して、もう一度お試しください。"
      : future ? "このセーブは新しいバージョンのゲームで作られました。ゲームを更新してからお試しください。"
      : "オートセーブを読み込めませんでした。タイトルの「引き継ぎ&バックアップ」からセーブを読み込めます。",
    options: [{ label: "閉じる", value: true, primary: true, test: "resume-load-error-close" }],
  });
  return false;
}
