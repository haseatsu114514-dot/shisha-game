import { imgFileUrl } from "../../core/img-file.js";
import { save, state } from "../../core/state.js";
import { el } from "../../core/util.js";
import { naruDuelDone, naruDuelOpen } from "../../chapters/naru-match.js";
import { battleBeatenThisCycle } from "../../daily/battle-trial.js";
import { createSpotlight } from "./craft/tutorial.js";

const DUEL_SPOT = "naru";
// 地図でスミさんが教えること。上から順に、まだ見ていない物を一つずつ出す。見たかどうかは flag に残し、次の周回でも繰り返さない。
// spot … 先にその店を選んでから出す（段の spot は、その段で札を見せる店）。vs … 札の「VS」を押せる時だけ出す（休みの日は待つ）。
const LESSONS = [
  { flag: "_vertical_map_tutorial_done", when: () => true, steps: () => [
    { target: "pad", say: "十字キーで行き先を選ぶ" },
    { target: "card", say: "行き先とそこにいる人が出る。写真でどんな所かも分かるよ" },
    { target: "chips", say: "「メニュー」の手帳で約束を見よう。「全体」で街を広く見られるよ" },
  ] },
  // DAY7: なるへの挑戦（#5938）。勝負の申し込みは、ここで光る「VS」をプレイヤーが自分で押す。
  { flag: "_vs_guide_done", when: naruDuelOpen, spot: DUEL_SPOT, vs: true, steps: () => [
    { target: "battle", label: "一台勝負", say: "「VS」を押すと、店の主に1対1の勝負を挑める" },
    { target: "battle", label: "勝負の決まり", say: "一台ずつ作って、常連3人に選んでもらう。票の多い方が勝ち" },
    { target: "battle", label: "使うもの", say: "行動も体力も、お金も葉も減らない。負けてもまた挑める" },
    { target: "battle", label: "力試し", say: "まずはなるだ。「VS」を押して、挑んでこい", startLabel: "地図に戻る" },
  ] },
  { flag: "_vs_guide_others_done", when: s => (s.chapter || 1) === 1 && naruDuelDone(s), spot: DUEL_SPOT, steps: s => [
    { target: ["battle", "card"], label: "なるとの勝負", say: battleBeatenThisCycle(s, "naru")
      ? "勝った相手は「勝利済み」になる。次に挑めるのは、次の周回だ" : "なるには、この「VS」からまた挑める。腕を磨いて行ってこい" },
    { target: "card", spot: "adam", label: "ほかの店主", say: "ほかの店主とも、親しくなると勝負の約束ができる" },
    { target: "card", label: "約束した店", say: "約束すると、その店の札にも「VS」が出る" },
    { target: "card", label: "勝つと", say: "勝つと教えてもらえる技もある。店に通ってみろ", startLabel: "わかった" },
  ] },
];

/** battle: 札の「VS」。visitable(id, vs): 今の地図でその店を選べるか（vs なら「VS」を押せるかも見る）。select(id): その店を選ぶ。 */
export function createMapTutorial(frame, { name, card, battle, visitable, select }) {
  const targets = {
    pad: () => frame.dpad,
    card: () => [name, card],
    battle: () => battle,
    chips: () => [...frame.chips.querySelectorAll('[data-id="menu"], [data-id="wide"]')],
  };
  const spotlight = createSpotlight({
    face: imgFileUrl("ui/face_icons/new/face_sumi.webp"),
    pick: (target) => targets[target]?.(),
    onStep: (step) => { if (step.spot && visitable(step.spot)) select(step.spot); },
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

  let owner = null, lesson = null;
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
    owner = lesson = null;
    window.removeEventListener("keydown", blockMenuKey, true);
  }

  function finish() {
    const played = owner, done = lesson;
    hide();
    if (!played || played !== state) return;
    played.flags[done.flag] = true;
    save();
    const focus = done.vs ? battle : frame.buttonA.disabled ? frame.chips.querySelector('[data-id="wide"]') : frame.buttonA;
    focus?.focus({ preventScroll: true });
  }

  return {
    /** 説明を出している間は true。ほかの案内を重ねない。 */
    sync(ready) {
      const due = ready && state?.flags ? LESSONS.find((item) => !state.flags[item.flag] && item.when(state)) : null;
      if (owner && (owner !== state || due !== lesson)) hide();
      if (!due) return false;
      if (owner) { spotlight.place(); return true; }
      if (due.spot) {
        // 確認の画面が閉じていて説明できる時だけ、その店を選んで出す。待つ間は、選んでいる行き先を動かさない。
        if (document.querySelector("#modal.show") || !visitable(due.spot, due.vs)) return false;
        select(due.spot);
      }
      owner = state;
      lesson = due;
      frame.root.append(root);
      blocked = [frame.picture, frame.telop, frame.ctrl, frame.over, document.getElementById("viewport")]
        .filter((node) => node && !node.inert);
      for (const node of blocked) node.inert = true;
      window.addEventListener("keydown", blockMenuKey, true);
      spotlight.open(lesson, lesson.steps(state));
      return true;
    },
    hide,
    relayout: spotlight.relayout,
  };
}
