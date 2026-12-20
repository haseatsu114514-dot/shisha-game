import { el } from "./util.js";
import { showScreen } from "./ui.js";

/** 章カードの骨格。章固有の見出し・MENU・追加要素は呼び出し側が保つ。 */
export function createChapterCard({ hud, screen, test, heading, menuButton, beforeNote, footerActions,
  guardCompletionCardInput, chapterClear = true, includeScene = true, returnScreen = false }) {
  return function card(owner, name, title, description, actions = [], note = "", sceneId = "", extra = []) {
    hud();
    const complete = name === "complete";
    const dataset = { test: test(name), ...(includeScene ? { scene: sceneId } : {}) };
    const items = footerActions ? [...actions, ...footerActions(owner, name)] : actions;
    // 順位表・章クリア・第5章のエキシビションは舞台自体を縦に組む。それ以外の
    // 行動選択では、文と選択肢だけを渡す（第3章の行程の「東京の地図」は先頭）。
    const choices = items.filter(item => item?.run);
    if (choices.length && !(complete && chapterClear) && name !== "second-cup" && typeof description === "string"
        && items.every(item => !item || item.run || item.matches?.(".ch2-contest-note"))
        && extra.every(node => !node || node.matches?.(".ch2-contest-note"))) {
      const root = el("main", { dataset: { ...dataset, verticalActions: "card" } });
      const map = beforeNote?.(sceneId, root);
      if (map) choices.unshift(map);
      root.verticalActions = { title, lead: description, choices };
      const rendered = showScreen(screen, root);
      if (returnScreen) return rendered;
      return;
    }
    const renderAction = item => item?.run ? el(`button.btn${item.primary ? ".primary" : ""}`, {
      type: "button", text: item.label, dataset: { test: item.test }, disabled: item.disabled, onclick: item.run,
    }) : item;
    // 完了カードは章のクリア画面（レベルアップの札を本文の外へ寄せる・#3938）。
    const panel = el(`main.ch2-contest${complete && chapterClear ? ".chapter-clear" : ""}`, { dataset }, [
      el("header.ch2-contest-header", [
        el("div", [el("p", { text: heading }), el("h1", { text: title })]),
        menuButton(owner),
      ]),
      description?.nodeType === 1 ? description : el("p.ch2-contest-description", { text: description }),
      ...(beforeNote ? [beforeNote(sceneId)] : []),
      note ? el("p.ch2-contest-note", { text: note }) : null,
      ...extra,
      el("div.ch2-contest-actions", choices.length ? items.map(renderAction) : items),
    ]);
    if (complete) guardCompletionCardInput?.(panel, owner.completionTaps);
    const rendered = showScreen(screen, panel);
    if (returnScreen) return rendered;
  };
}
