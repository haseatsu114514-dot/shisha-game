// 残り口数は本編が更新するまま残し、提供できる金・虹の時だけ表示を切り替える。
export function pull(view) {
  const ready = document.createElement("span");
  ready.className = "vtc-pull-ready";
  ready.textContent = "提供できます";
  view.ctrl.querySelector(".vtc-pull-target").after(ready);
}
