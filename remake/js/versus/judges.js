// 審査員データ。対戦相手を選ぶ画面・機材を選ぶ画面・作りパート（一時停止つき）の、どこから開いても同じ一枚を見せる。
// 載せるのは、票の計算（rules.js の appraise）に使う「吸い感」と「四つの味の好き度」だけ（2026-12-25 オーナー）。
// 審査員を横に並べ、同じ味を全員ぶん見比べられるようにする。何人いてもスクロールなしで収める。
import { el } from "../core/util.js";
import { DRAW_LEVELS } from "../core/judge-preferences.js";
import { GENRES } from "../core/flavor-genres.js";
import { judgePortrait } from "./guests.js";
import { FINAL, favoriteTaste, likingOf, popularity } from "./rules.js";

/** 選択画面の顔札とひとこと。好みはいちばん好きな味だけを「フルーティ大好き」の形で出し、博士戦は「甘い派・刺激派」で分ける。 */
export function judgeEntries(rival) {
  return rival.judges.map(guest => {
    const taste = favoriteTaste(guest);
    return {
      id: guest.id, role: guest.code, name: guest.name, comment: guest.comment,
      preference: guest.camp ?? GENRES[taste].label + guest.taste[taste], taste: GENRES[taste].color,
      color: guest.color, portrait: judgePortrait(guest),
    };
  });
}

// 本編の審査員紹介と同じ4段階と印。
const LIKING = [["苦手", "▼"], ["ふつう", ""], ["好き", "♥"], ["大好き", "♥"]];
const steps = (count, lit) => el("span.sv-steps", { "aria-hidden": "true" }, Array.from({ length: count }, (_, i) => el(lit(i) ? "i.on" : "i")));

// 上段の印と審査員表の行頭で、同じ人気度と色を使う。プラス・マイナスは色だけに頼らない。
function tasteMark(judges, id) {
  const { label, color, icon } = GENRES[id];
  const score = popularity(judges, id);
  const value = score > 0 ? "+" + score : String(score).replace("-", "−");
  return el("span.sv-demand", {
    title: label + "の人気度 " + value, style: { "--g": color },
    dataset: { popularity: score, sign: score > 0 ? "plus" : score < 0 ? "minus" : "even" },
  }, [
    el("i.vtc-genre", { html: `<svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg>` }),
    el("strong", value),
  ]);
}

export function tasteMarks(judges) {
  return el("span.vs-tastes", { "aria-hidden": "true" }, Object.keys(GENRES).map(id => tasteMark(judges, id)));
}

function judgeTable(judges) {
  const row = (label, cells, props = {}) => el("tr", props, [el("th", { scope: "row" }, label), ...cells]);
  return el("table", [
    el("thead", [el("tr", [el("td", "人気度"), ...judges.map(guest => el("th", { scope: "col", style: { "--judge-color": guest.color } }, [
      el("span.sv-judge-face", [el("img", { src: judgePortrait(guest), alt: "", class: guest.code ? "shadow" : "" })]),
      el("b", guest.code ?? guest.name), el("small", guest.alias ?? guest.camp),
    ]))])]),
    el("tbody", [
      row("吸い感", judges.map(guest => el("td", { dataset: { level: "好き" } }, [
        el("b", "♥" + guest.feel), steps(DRAW_LEVELS.length, i => DRAW_LEVELS[i] === guest.feel),
      ])), { class: "sv-feel" }),
      ...Object.entries(GENRES).map(([id, { label, color }]) => row([
        tasteMark(judges, id), label,
      ], judges.map(guest => {
        const level = likingOf(guest, id), at = LIKING.findIndex(([name]) => name === level);
        return el("td", { dataset: { level } }, [el("b", LIKING[at][1] + level), steps(LIKING.length, i => i <= at)]);
      }), { style: { "--taste": color } })),
    ]),
  ]);
}

// 「閉じる」の真下に「勝負」や作業台のボタンがある。閉じた位置の連打だけを短く受け止める。
function guardRepeatTap(event) {
  if (!event.detail) return; // キーボードで閉じた時
  const guard = new AbortController();
  const stop = next => {
    if (next.type === "click" && !next.detail) return;
    // 重い画面でイベントの処理が遅れても、押した時刻で判定する。
    if (next.timeStamp - event.timeStamp > 240) return;
    if (Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) > 18) return;
    if (next.target.closest?.("dialog[open]")) return;
    next.preventDefault();
    next.stopPropagation();
  };
  // 作業中は押した瞬間に動く操作もある。
  for (const type of ["pointerdown", "click"]) window.addEventListener(type, stop, { capture: true, signal: guard.signal });
  setTimeout(() => guard.abort(), 1000);
}

/** 審査員データの札を開く。closed は閉じるまで待つ約束、working は作業中（作業台を止めている）。 */
export function openJudgeSheet(rival, { working = false } = {}) {
  const close = el("button.sv-judges-close", { type: "button", text: working ? "作業に戻る" : "閉じる" });
  const dialog = el("dialog.sv-judges-sheet", { "aria-label": rival.name + "戦の審査員データ" }, [el("div", [
    el("header", [
      el("h2", "審査員データ"),
      working ? el("b", "一時停止中") : el("span", rival.id === FINAL.id ? "FINAL　" + rival.shop : rival.shop),
    ]),
    judgeTable(rival.judges),
    el("footer", [close]),
  ])]);
  // 札の外を押しても閉じる。中を押した分は通さない。
  dialog.addEventListener("click", event => {
    if (event.target !== dialog && !close.contains(event.target)) return;
    guardRepeatTap(event);
    dialog.close();
  });
  dialog.addEventListener("keydown", event => {
    event.stopPropagation(); // 作業台や選択画面のキー操作へ渡さない
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  });
  const closed = new Promise(resolve => dialog.addEventListener("close", () => {
    dialog.remove();
    resolve();
  }, { once: true }));
  document.body.append(dialog);
  dialog.showModal();
  close.focus({ preventScroll: true });
  return { closed, close: () => dialog.close() };
}
