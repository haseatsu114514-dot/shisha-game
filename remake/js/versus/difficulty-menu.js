import { el } from "../core/util.js";
import { STORY_DIFFICULTIES } from "./story-difficulty.js";

// 選ぶだけでは記録も時計も動かさない。カードからの再開時はこの後に消去確認がある。
export function chooseDifficulty(root, sound) {
  return new Promise(resolve => {
    let selected = "normal";
    const options = Object.entries(STORY_DIFFICULTIES).map(([id, { label, hint }], index) =>
      el("button.sv-course", { type: "button", dataset: { difficulty: id },
        onclick: () => pick(id) }, [
        el("i", { "aria-hidden": "true" }, Array.from({ length: index + 1 }, () => el("i"))),
        el("b", label), el("small", hint),
      ]));
    const start = el("button.sv-go", { type: "button", onclick: () => {
      sound("confirm");
      dialog.close(selected);
    } });
    const back = el("button.sv-back", { type: "button", text: "戻る", onclick: () => {
      sound("cursor");
      dialog.close();
    } });
    const dialog = el("dialog.sv-difficulty", { "aria-labelledby": "sv-difficulty-title",
      onclose: () => { dialog.remove(); resolve(dialog.returnValue || null); } }, [
      el("header", [el("small", "STORY MODE"), el("h1", { id: "sv-difficulty-title", text: "難易度を選べ" })]),
      el("div.sv-courses", { role: "group", "aria-label": "難易度" }, options),
      el("p", "穴あけ・炭焼き・弾幕と審査が変わります"),
      el("p", "再戦もクリアまで同じ難易度です"),
      el("footer", [back, start]),
    ]);
    function pick(id) {
      if (selected !== id) sound("cursor");
      selected = id;
      for (const button of options) button.setAttribute("aria-pressed", String(button.dataset.difficulty === id));
      start.textContent = STORY_DIFFICULTIES[id].label + "で進む";
    }
    pick(selected);
    root.append(dialog);
    dialog.showModal();
    options.find(b => b.dataset.difficulty === selected).focus({ preventScroll: true });
  });
}
