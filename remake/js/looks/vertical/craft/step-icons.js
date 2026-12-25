// 工程の並びの絵記号（試作の ICONS と同じ 24×24 の線画）。本編の工程（craft/progress.js の PHASES）ごと
export const STEP_ICONS = {
  water: '<path d="M12 3.5C10 7 6.5 10.4 6.5 14.5a5.5 5.5 0 0 0 11 0c0-4.1-3.5-7.5-5.5-11Z"/><path d="M9 15a3 3 0 0 0 2 2.5"/>',
  pack: '<path d="M5 8h14l-1.5 5.5a4 4 0 0 1-3.9 3h-3.2a4 4 0 0 1-3.9-3zM9 20h6M12 16.5V20"/>',
  mix: '<path d="M4 19C3 9 10 5 21 3c-1 11-6 17-17 16Zm0 0 11-10m-5 5V9m0 5h5"/>',
  holes: '<circle cx="12" cy="12" r="8"/><circle class="f" cx="9" cy="10" r="1"/><circle class="f" cx="15" cy="10" r="1"/><circle class="f" cx="12" cy="15" r="1"/>',
  heat: '<path d="M12 3.5c1 3.5 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2 1-3.3 2-4.6.3 1.6 1 2.5 2 2.9-.3-2.9.2-5.4 1-8z"/>',
  steam: '<path d="M7 20c-2-2.5 2-4.5 0-7s2-4.5 0-7M12 20c-2-2.5 2-4.5 0-7s2-4.5 0-7M17 20c-2-2.5 2-4.5 0-7s2-4.5 0-7"/>',
  pull: '<path d="M3 9.5h10a3 3 0 1 0-3-3M3 14.5h14a3 3 0 1 1-3 3"/>',
  serve: '<circle cx="12" cy="6.6" r="1.4" class="f"/><path d="M4.2 17.3a7.8 7.8 0 0 1 15.6 0z"/><path d="M2.6 20.2h18.8"/>',
  care: '<path d="M3.5 18h17M5.5 18a6.5 6.5 0 0 1 13 0M12 9v2.5"/><circle cx="12" cy="7.6" r="1.3"/>',
};
export const craftIcon = (paths, viewBox = "0 0 24 24") => `<svg class="vtc-ic" viewBox="${viewBox}" aria-hidden="true">${paths}</svg>`;
