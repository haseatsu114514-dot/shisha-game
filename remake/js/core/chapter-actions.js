import { el } from "./util.js";

/** 章固有のボタンで、完了時の操作を進む・タイトルの順に並べる。 */
export function completionActions(owner, button, next, { onTitle, prefix = "complete" }) {
  const actions = [next];
  if (onTitle) actions.push(button(owner, "タイトルへ", `${prefix}-title`, onTitle));
  return actions;
}

/** 章ごとのsession判定・表示名を保ったまま、ボタンの実行だけを共通化する。 */
export function createChapterActions({ current, test, logName, renderError,
  buttonOwner = owner => owner, buttonDisabled, setBusy = (owner, value) => { owner.busy = value; },
  clearBusyIfCurrent = false, returnCurrent = false, card = false }) {
  function button(owner, text, name, action, primary = false, disabled = false) {
    const run = () => perform(buttonOwner(owner), action);
    // 章カードは縦の選択肢か、順位表などと一緒に表示するボタンかを card 側で決める。
    if (card && globalThis.document?.documentElement?.dataset?.vtOnly === "on") {
      return { label: text.replace(/\s+/g, " ").trim(), test: test(name), primary, disabled, run };
    }
    return el(`button.btn${primary ? ".primary" : ""}`, { type: "button", text,
      dataset: { test: test(name) }, ...(buttonDisabled ? { disabled: buttonDisabled(owner, disabled) } : {}),
      onclick: run });
  }

  async function perform(owner, action) {
    if (!current(owner) || owner.busy) return returnCurrent ? false : undefined;
    setBusy(owner, true);
    try {
      await action();
      if (returnCurrent) return current(owner);
    }
    catch (error) {
      if (current(owner)) { console.error(logName, error); renderError(owner, error, action); }
      if (returnCurrent) return false;
    } finally { if (!clearBusyIfCurrent || current(owner)) setBusy(owner, false); }
  }

  return { button, perform };
}
