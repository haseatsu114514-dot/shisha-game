// 本編と試遊で使う盤専用の意匠。状態・費用・保存は扱わない。
const icons = {
  summary: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  sound: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m-5 0 5-5",
  next: "M12 2v4m0 12v4M2 12h4m12 0h4M12 4a8 8 0 1 1-.01 0M12 10l2 2-2 2-2-2z",
  overview: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  in: "M5 12h14M12 5v14",
  out: "M5 12h14",
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M6 18 18 6",
  more: "M9 5l7 7-7 7",
  check: "M4 12l5 5 11-11",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  body: "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6zM19 2v4m-2-2h4",
  sense: "M2 12Q12-2 22 12 12 26 2 12zM12 8a4 4 0 1 1-.01 0",
  wisdom: "M12 8Q9 3 3 3v13q5 0 9 5 4-5 9-5V3q-6 0-9 5v13M6 8l3 2m6 0 3-2",
  flame: "M13 2C14 9 4 10 6 17Q7 21 11 22Q8 17 14 13Q14 16 16 17Q17 20 14 22C24 19 18 6 13 2Z",
};
export const emberIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
export const emberAccent = {
  minto: "#77efd2", hiyori: "#ffab98", tsumugi: "#e4a5ff",
  sumi: "#92b5f3", adam: "#f89073", naru: "#ffd077",
};
export const emberClasp = `<svg class="clasp" viewBox="0 0 32 32" aria-hidden="true">
  <path d="M9 14V10a7 7 0 0 1 14 0v4" stroke-width="3"/>
  <path fill="currentColor" fill-rule="evenodd" stroke="none"
    d="M6 12h20q2 0 2 2v10q0 2-2 2l-10 4-10-4q-2 0-2-2V14q0-2 2-2ZM16 16a2.6 2.6 0 0 0-1.35 4.8l-.8 3.3h4.3l-.8-3.3A2.6 2.6 0 0 0 16 16Z"/>
</svg>`;
export const emberMount = `<svg class="mount" viewBox="-50 -50 100 100" aria-hidden="true">
  <circle r="39" stroke-width="2.7"/>
  <path d="M-40-14Q-34-34-13-40 M13-40Q34-34 40-14 M40 14Q34 34 13 40 M-13 40Q-34 34-40 14"/>
  <path fill="currentColor" stroke="none" d="M0-50 5-43 0-36-5-43ZM0 50 5 43 0 36-5 43ZM-50 0-43-4-38 0-43 4ZM50 0 43-4 38 0 43 4Z"/>
</svg>`;
export const emberEmblem = `<svg class="emblem" viewBox="0 0 48 52" aria-hidden="true">
<path
d="M22 48C10 46 3 38 6 27Q8 21 15 16C9 29 25 28 21 13Q19 6 25 1C22 10 39 14 31 29Q39 25 38 18C51 37 35 47 26 48C42 39 34 29 25 21C27 30 9 34 22 48Z"
fill="currentColor"
/>
<path d="M24 48Q15 40 26 32Q33 40 24 48" fill="#fff5ce" />
</svg>`;

// 盤の外で数字を作らない、描画専用の粒。大きな柄や配色はどちらの入口も同じ。
export function emberDust(root) {
  for (let i = 0; i < 16; i++) {

    const mote = document.createElement("i");
    mote.style.cssText = `left:${(i * 29.37) % 100}%;top:${(i * 18.73) % 100}%;animation-delay:-${i % 11}s;animation-duration:${7 + i % 8}s`;
    root.append(mote);
  }
}
