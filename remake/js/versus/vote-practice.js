// 対戦結果から開く試算。元の一台・審査員・相手・戦績には書き込まない。
import { el } from "../core/util.js";
import { DRAW_LEVELS, drawCenter, drawLabel } from "../core/judge-preferences.js";
import { compareEntries } from "./duel-rules.js";
import { FLAVORS, MIX_LIMIT, shortFlavor } from "./rules.js";

export function canPracticeVote({ friend, series, ghost, entries }) {
  return !friend && !series && !ghost && entries.length === 2 && entries.every(entry => !entry.failed);
}

function canMove(mix, from, to) {
  return from !== to && Object.hasOwn(FLAVORS, to) && mix[from] > 0
    && (Object.hasOwn(mix, to) || mix[from] === 1 || Object.keys(mix).length < MIX_LIMIT);
}

export function moveVoteGram(mix, from, to) {
  if (!canMove(mix, from, to)) return mix;
  const next = { ...mix, [from]: mix[from] - 1, [to]: (mix[to] ?? 0) + 1 };
  if (!next[from]) delete next[from];
  return next;
}

export function practiceCup(original, { mix, score, resistance }) {
  // 技術点を直接試すときは、5項目の平均と矛盾しない仮の工程を採点にだけ渡す。
  const steps = score === original.score ? original.steps : {
    ...original.steps, holes: score, heat: score, steam: score, pull: score,
  };
  return { ...original, mix, score, steps, resistance, feel: drawLabel(resistance) };
}

const button = (cls, text, onclick) => el("button." + cls, { type: "button", text, onclick });
const points = score => Number(score.toFixed(1)) + "点";

export function openVotePractice({ rival, entries, players, side, votes, trigger, sound }) {
  const original = entries[side];
  const starting = {
    mix: original.mix, score: original.score,
    resistance: original.resistance ?? drawCenter(original.feel),
  };
  let draft = { ...starting };
  const key = seat => seat == null ? "hold" : seat === side ? "self" : "cpu";
  const voteLabel = { hold: "見送り", self: "自分", cpu: "CPU" };
  const originalVotes = votes.filter(v => v.side === side).length;
  const status = el("p.sv-pv-scoreline", { role: "status" });
  const changed = [];
  const rows = rival.judges.map((guest, i) => {
    const before = key(votes[i].side);
    const name = guest.alias ?? guest.name;
    const after = el("td");
    changed.push({ name, before, after });
    return el("tr", [el("th", { scope: "row", text: name }), el("td", { dataset: { vote: before } }, voteLabel[before]), after]);
  });
  const table = el("table.sv-pv-ballots", [
    el("thead", [el("tr", ["審査員", "元の票", "練習の票"].map(text => el("th", { scope: "col", text })))]),
    el("tbody", rows),
  ]);

  const from = el("select", { "aria-labelledby": "sv-pv-from-label", onchange: updateDestinations });
  const to = el("select", { "aria-labelledby": "sv-pv-to-label" });
  const mixText = el("p.sv-pv-mix");
  const move = button("sv-pv-move", "1g移す", () => {
    draft.mix = moveVoteGram(draft.mix, from.value, to.value);
    sound("cursor");
    updateMix();
    updateVotes();
  });
  const technology = el("output");
  function adjustScore(delta) {
    const next = Number((draft.score + delta).toFixed(1));
    draft.score = Math.min(100, Math.max(0, next));
    sound("cursor");
    updateVotes();
  }
  const down = button("sv-pv-adjust", "−1", () => adjustScore(-1));
  const up = button("sv-pv-adjust", "＋1", () => adjustScore(1));
  down.setAttribute("aria-label", "技術点を1点下げる");
  up.setAttribute("aria-label", "技術点を1点上げる");
  const draw = DRAW_LEVELS.map(feel => button("sv-pv-draw", feel, () => {
    draft.resistance = drawCenter(feel);
    sound("cursor");
    updateVotes();
  }));
  const reset = button("sv-pv-reset", "元に戻す", () => {
    draft = { ...starting };
    sound("cursor");
    updateMix();
    updateVotes();
  });
  const close = button("sv-pv-close", "結果に戻る", () => dialog.close());
  const dialog = el("dialog.sv-dr-practice", { "aria-labelledby": "sv-practice-title" }, [
    el("div.sv-pv-heading", [el("h2#sv-practice-title", "一票を取り返す練習"), el("p", "同じ審査員・同じCPUの一台で試せる")]),
    el("div.sv-pv-body", [
      status, table,
      el("div.sv-pv-recipe", [
        el("div.sv-pv-row", [el("b", "配合　12g・最大6種"), move]),
        mixText,
        el("div.sv-pv-select", [
          el("label", [el("span#sv-pv-from-label", "移す葉"), from]),
          el("label", [el("span#sv-pv-to-label", "移し先の葉"), to]),
        ]),
      ]),
      el("div.sv-pv-row.sv-pv-tech", [
        el("b", ["技術点 ", technology]),
        el("div", { role: "group", "aria-label": "技術点の調整" }, [down, up]),
      ]),
      el("div.sv-pv-row.sv-pv-feel", [
        el("b", "吸い感（各段の中央）"),
        el("div", { role: "group", "aria-label": "吸い感を各段の中央で試す" }, draw),
      ]),
    ]),
    el("div.sv-pv-actions", [reset, close]),
  ]);
  const option = (id, disabled = false) => el("option", {
    value: id, disabled, text: FLAVORS[id] + (draft.mix[id] ? " " + draft.mix[id] + "g" : ""),
  });
  function updateDestinations() {
    const preferred = to.value;
    const keys = Object.keys(FLAVORS).filter(id => id !== from.value);
    const available = keys.filter(id => canMove(draft.mix, from.value, id));
    to.replaceChildren(...keys.map(id => option(id, !available.includes(id))));
    to.value = available.includes(preferred) ? preferred : (available[0] ?? "");
    move.disabled = !available.length;
  }
  function updateMix() {
    const preferred = from.value;
    const keys = Object.keys(draft.mix);
    from.replaceChildren(...keys.map(id => option(id)));
    from.value = keys.includes(preferred) ? preferred : keys[0];
    mixText.textContent = keys.map(id => shortFlavor(id) + " " + draft.mix[id] + "g").join(" ／ ");
    updateDestinations();
  }
  function updateVotes() {
    const revised = entries.map((entry, i) => i === side ? practiceCup(entry, draft) : entry);
    const result = compareEntries(rival, ...revised, players);
    const trialVotes = result.votes.filter(v => v.side === side).length;
    const changes = [];
    changed.forEach(({ name, before, after }, i) => {
      const now = key(result.votes[i].side);
      after.textContent = voteLabel[now];
      after.dataset.vote = now;
      after.toggleAttribute("data-changed", now !== before);
      if (now !== before) changes.push(name + "は" + voteLabel[now]);
    });
    const outcome = result.winner == null ? "引き分け" : result.winner === side ? "勝ち" : "負け";
    status.textContent = "自分の票　" + originalVotes + " → " + trialVotes + "票　" + outcome;
    status.setAttribute("aria-label", status.textContent + (changes.length ? "。" + changes.join("、") : "。変化なし"));
    technology.textContent = points(draft.score);
    down.disabled = draft.score === 0;
    up.disabled = draft.score === 100;
    draw.forEach((pick, i) => pick.setAttribute("aria-pressed", String(DRAW_LEVELS[i] === revised[side].feel)));
  }
  dialog.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  updateMix();
  updateVotes();
  trigger.closest(".sv-duel-result").append(dialog);
  dialog.showModal();
  close.focus({ preventScroll: true });
}
