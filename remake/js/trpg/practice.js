import { el } from "../core/util.js";
import { DICE, outcomeOf, PLAYER_SEAT } from "./session.js";

// 体験用の出目は卓の乱数列と独立。判定と演出には本編と同じ関数を使う。
export function practiceRoll(stat, bonus, random = Math.random) {
  const die = () => 1 + Math.floor(random() * DICE.sides);
  const dice = [die(), die()];
  return { dice, stat, base: bonus, bonus, ...outcomeOf(dice, bonus) };
}

/** 表紙を残したまま、サイとはじめで一場面だけ遊ぶ。しおりや夜の行動には触れない。 */
export function openPractice(story, { stats, statLabel, name, button, modal, rollShow, portrait, onClose }) {
  const actor = el("div.trpg-practice-actor", { "aria-hidden": "true" });
  const speaker = el("b"), speech = el("p"), note = el("div.trpg-practice-note");
  const dialogue = el("div.trpg-practice-line", { "aria-live": "polite" }, [speaker, speech, note]);
  const pop = modal(story.title, [actor, dialogue], [], { skin: "trpg-practice", onDismiss: close });
  if (!pop) return;
  const { box } = pop, actions = box.querySelector(".trpg-modal-actions");
  box.dataset.test = "trpg-practice";
  const exit = button("練習をやめる", "trpg-practice-exit", close);
  box.querySelector("h2").append(exit);
  let rolling = false;
  function close() {
    if (rolling) return;
    pop.close();
    onClose();
  }
  function scene(id, face, line, aside, buttons) {
    actor.replaceChildren(el("div", portrait(id, face)));
    speaker.textContent = name(id);
    speech.textContent = line;
    note.replaceChildren(...aside);
    actions.replaceChildren(...buttons);
    buttons[0].focus({ preventScroll: true });
  }
  function choose() {
    exit.hidden = false;
    scene("sai", "normal", story.intro, ["はじめの行動を選びましょう。数字が大きいほど得意です。"],
      story.choices.map(choice => {
        const { stat, label } = choice;
        const pick = button(label, "trpg-practice-" + stat, () => declare(choice), { class: "trpg-practice-pick" });
        pick.append(el("b", { text: statLabel(stat) + " ＋" + stats[stat] }));
        return pick;
      }));
  }
  function declare(choice) {
    const { stat, line } = choice, bonus = stats[stat], ability = statLabel(stat);
    const roll = button("ダイスを振る", "trpg-practice-roll", () => {
      if (rolling) return;
      rolling = true;
      const result = practiceRoll(stat, bonus);
      roll.disabled = exit.disabled = back.disabled = true;
      box.focus({ preventScroll: true });
      const finish = () => {
        rolling = false;
        exit.hidden = true;
        exit.disabled = false;
        const [a, b] = result.dice;
        const outcome = result.special === "critical" ? "20の目で成功！"
          : { success: "成功！", mixed: "ひと手間", trouble: "思わぬ出来事" }[result.grade];
        const sum = el("strong", { dataset: { test: "trpg-practice-result" },
          text: a + " ＋ " + b + " ＋ " + bonus + " ＝ " + result.total + "　" + outcome });
        scene("sai", "smile", choice[result.grade], [sum, story.ending], [
          button("表紙へ戻る", "trpg-practice-close", close, { class: "primary" }),
          button("もう一度試す", "trpg-practice-retry", choose),
        ]);
      };
      if (!rollShow(result, { title: story.title, who: name(PLAYER_SEAT), statName: ability, onDone: finish })) finish();
    }, { class: "primary" });
    const back = button("行動を選び直す", "trpg-practice-back", choose);
    scene(PLAYER_SEAT, "serious", line, [
      el("strong", { text: "ダイス2個 ＋ " + ability + bonus + " で " + DICE.success + " 以上なら成功" }),
      "20の目が出ても成功です。届かなくても物語は続きます。",
    ], [roll, back]);
  }
  choose();
}
