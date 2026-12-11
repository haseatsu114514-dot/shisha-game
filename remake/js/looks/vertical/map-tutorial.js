import { imgFileUrl } from "../../core/img-file.js";
import { save, state } from "../../core/state.js";
import { el } from "../../core/util.js";
import { createSpotlight } from "./craft/tutorial.js";

const TUTORIAL_FLAG = "_vertical_map_tutorial_done";
const MOVE_LINES = {
  行く: "「行く」を押すと移動する",
  休む: "「休む」を押すと家に戻る",
  決定: "「決定」で選んだ項目を確定する",
};

export function createMapTutorial(frame, { name, card }) {
  const targets = {
    pad: () => frame.dpad,
    card: () => [name, card],
    move: () => frame.buttonA,
    chips: () => [...frame.chips.querySelectorAll('[data-id="menu"], [data-id="wide"]')],
  };
  const spotlight = createSpotlight({
    face: imgFileUrl("ui/face_icons/new/face_sumi.webp"),
    pick: (target) => targets[target]?.(),
    onClose: finish,
  });
  const { root } = spotlight;
  root.classList.add("vt-map-tutorial");
  root.dataset.test = "vt-map-tutorial";
  root.setAttribute("aria-label", "スミさんの地図の説明");
  const next = root.querySelector(".vtc-tut-next");
  const go = root.querySelector(".vtc-tut-go");
  next.textContent = "つぎへ";
  next.setAttribute("aria-label", next.textContent);
  const skip = el("button.vt-map-tutorial-skip", {
    type: "button", text: "スキップ", dataset: { test: "vt-map-tutorial-skip" },
    onclick: (event) => { event.stopPropagation(); finish(); },
  });
  next.before(skip);

  let owner = null;
  let blocked = [];
  // 本編の HUD は M キーでも開くので、画面を覆っている間はその入力も止める。
  function blockMenuKey(event) {
    if (event.key !== "m" && event.key !== "M") return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  root.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key !== "Tab") return;
    event.preventDefault();
    // 各段で操作できるのはスキップと、今見えている送りボタン。
    (document.activeElement === skip ? (next.hidden ? go : next) : skip).focus({ preventScroll: true });
  });

  function hide() {
    spotlight.hide();
    root.remove();
    for (const node of blocked) node.inert = false;
    blocked = [];
    owner = null;
    window.removeEventListener("keydown", blockMenuKey, true);
  }

  function finish() {
    const played = owner;
    hide();
    if (!played || played !== state) return;
    played.flags[TUTORIAL_FLAG] = true;
    save();
    (frame.buttonA.disabled ? frame.chips.querySelector('[data-id="wide"]') : frame.buttonA)?.focus({ preventScroll: true });
  }

  return {
    sync(ready) {
      if (!ready || !state?.flags || state.flags[TUTORIAL_FLAG]) { if (owner) hide(); return; }
      if (owner === state) { spotlight.place(); return; }
      if (owner) hide();
      owner = state;
      frame.root.append(root);
      blocked = [frame.picture, frame.telop, frame.ctrl, frame.over, document.getElementById("viewport")]
        .filter((node) => node && !node.inert);
      for (const node of blocked) node.inert = true;
      window.addEventListener("keydown", blockMenuKey, true);
      spotlight.open(owner, [
        { target: "pad", say: "十字キーで行き先を選ぶ" },
        { target: "card", say: "行き先とそこにいる人が出る。写真でどんな所かも分かるよ" },
        { target: "move", say: MOVE_LINES[frame.buttonA.textContent] ?? "行ける場所を選んで、丸いボタンを押すと移動できる" },
        { target: "chips", say: "「メニュー」の手帳で、約束した予定を確認できます。「全体」で街を広く見られるよ" },
      ]);
    },
    hide,
    relayout: spotlight.relayout,
  };
}
