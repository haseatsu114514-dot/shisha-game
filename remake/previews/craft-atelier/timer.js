// すべて本編のボタンを再利用。上のタイマーとの連動や長さの制限は変えない。
export function timer(view) {
  const { ctrl, spots, sync, leave } = view;
  const reset = ctrl.querySelector(".vtc-preset.reset");
  ctrl.insertBefore(reset, spots.start);
  spots.set.push(reset);

  // 外枠が次の予想を描く直前に、圧縮済みの目盛りから前回の範囲を写す。
  // 計算も範囲の丸め方も本編に任せる。初回とリセット時は印を出さない。
  const trace = document.createElement("i");
  trace.className = "vtc-previous-range";
  trace.setAttribute("aria-hidden", "true");
  let end;
  view.sync = (panel, bench) => {
    const previous = view.seconds;
    sync(panel, bench);
    if (previous === view.seconds) return;
    clearTimeout(end);
    trace.remove();
    const tube = ctrl.closest(".vtc")?.querySelector(".vtc-th-tube");
    const range = tube?.querySelector(".vtc-th-range:not([hidden])");
    if (!previous || !view.seconds || !range || !panel.querySelector(".thermo-range:not([hidden])")) return;
    trace.style.bottom = range.style.bottom;
    trace.style.height = range.style.height;
    tube.querySelector(".vtc-th-pointer").after(trace);
    end = setTimeout(() => trace.remove(), 1600);
  };
  view.leave = () => {
    clearTimeout(end);
    trace.remove();
    leave();
  };
}
