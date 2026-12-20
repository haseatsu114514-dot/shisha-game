// 配合の入力、絞り込み、器の描画は縦画面の mixView に任せる。
export function mix(view) {
  const { summary, selected } = view.spots;
  const { sync, leave } = view;

  // 現在量は秤に出ている。帯には必要な量だけ残す。単体指定は左の課題名に量を含む。
  const target = document.createElement("b");
  summary.querySelector(".vtc-mix-target").lastElementChild.replaceWith(target);
  view.sync = (panel, bench) => {
    sync(panel, bench);
    const rule = panel.querySelector(".mix .reg-line")?.dataset;
    if (!rule) return;
    const { exact, minimum, cap } = rule;
    const text = exact ? "" : minimum === cap ? `規定 ${cap}g` : `${minimum}〜${cap}g`;
    if (target.textContent !== text) target.textContent = text;
  };

  // 選択を切り替えただけでは計量は走らない。新しく表示された葉の手持ちだけを区別する。
  const stock = new MutationObserver(() => {
    const note = selected.querySelector("small");
    if (note?.textContent.startsWith("残り")) note.textContent = note.textContent.replace(/^残り/, "手持ち ");
  });
  stock.observe(selected, { childList: true });
  view.leave = () => { stock.disconnect(); leave(); };
}
