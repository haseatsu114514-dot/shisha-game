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
  body: "M4 10l8-3 8 3v9l-8 3-8-3zM4 10l8 3 8-3M12 13v9M6 6 4 4m8 0V1m6 5 2-2",
  sense: "M12 2C11 5 5 10 5 15a7 7 0 0 0 14 0C19 10 13 5 12 2Z M9 16q1 3 4 2 M18 5a1.7 1.7 0 1 0 .1 0Z",
  wisdom: "M6 18C2 9 10 6 14 6Q19 5 21 2C22 13 18 22 6 18ZM3 22 16 9M10 15l1-5M12 13l4 1",
  flame: "M13 2C14 9 4 10 6 17Q7 21 11 22Q8 17 14 13Q14 16 16 17Q17 20 14 22C24 19 18 6 13 2Z",
};
export const emberIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;

// 盤の色のガラスに金の光を入れる。マスと詳細の札が同時に並ぶので、共通の id は使わない。
const tint = "var(--tint)", light = "var(--light)", shade = "var(--tone)", gold = "#ffe19c";
const fill = (d, color = tint) => `<path fill="${color}" d="${d}"/>`;
const line = (d, color = light, width = 1.6) => `<path stroke="${color}" stroke-width="${width}" d="${d}"/>`;
const gleam = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${light}"/>`;

const motifs = {
  // 才能。火の揺れ、熾きの光とラウンジの夜。
  stamina: fill("M10 22C-1 19 6 10 4 8Q7 9 8 12C7 6 13 6 11 1Q18 5 17 12L20 9Q24 19 14 22Z")
    + fill("M11 22Q6 19 11 13L14 9Q13 14 16 16Q17 20 13 22Z", gold)
    + fill("M11 22Q9 19 13 16Q16 21 13 22Z", "#fff9e0"),
  sleep: fill("M13 2A10 10 0 1 0 22 16C13 18 7 10 13 2Z")
    + line("M10 3Q4 5 3 11") + fill("M17 2L18.5 6 22 8 18.5 9.5 17 14 15.5 9.5 12 8 15.5 6Z", gold),
  charm: fill("M12 22C9 19 1 15 1 9C1 3 8 1 12 6C16 1 23 3 23 9C23 15 15 19 12 22Z")
    + fill("M1 10C6 18 16 15 22 11Q20 16 12 22Q3 16 1 10Z", shade)
    + line("M4 9Q4 5 8 6M13 20 18 16", gold),
  stage: fill("M12 1Q14 10 23 12Q14 14 12 23Q10 14 1 12Q10 10 12 1Z", gold)
    + fill("M12 7 16 12 12 17 8 12Z", shade)
    + line("M4 4 6 6M18 18 20 20M4 20 6 18M18 6 20 4", tint, 2.6),
  floorRare: fill("M2 9H18V13A8 8 0 0 1 2 13Z") + line("M18 10Q26 9 20 15L16 16M3 22H19", gold, 2)
    + line("M6 6C3 3 9 4 7 1M12 6C10 4 15 4 14 2M5 12Q5 16 8 17"),

  // 感覚。水を抜ける泡と、流れの違う煙。
  heat: fill("M5 17C-4 11 8 10 5 4C13 9 2 11 5 17ZM12 18C2 11 16 8 11 1C22 8 9 11 12 18ZM18 17C11 12 23 10 19 4C27 10 16 12 18 17Z")
    + line("M3 19Q12 23 21 19", gold, 2.4),
  pull: fill("M11 1C10 5 3 11 3 15A8 8 0 0 0 19 15C19 10 13 6 11 1Z")
    + fill("M3 14Q6 12 11 15T19 14A8 8 0 0 1 3 14Z", shade)
    + line("M6 16Q7 20 11 20") + gleam(10, 10, 1.6) + gleam(18, 6, 2.1),
  dodge: fill("M2 18Q4 9 10 7L22 3Q20 8 12 11L20 9Q18 14 9 15L15 15Q13 19 2 18Z")
    + line("M2 21Q7 12 17 8", gold),
  breath: line("M2 9H12C20 9 14-1 10 5M2 14H18C23 14 23 7 19 8", tint, 2.6)
    + line("M6 18H12C17 18 15 24 11 21", gold, 2.3),
  luck: fill("M12 11C-1 13 2-1 8 3Q12-1 12 11ZM13 11C12-1 24 0 21 7Q24 12 13 11ZM11 12C12 23 1 23 3 17Q0 12 11 12ZM13 12C24 10 25 22 18 20Q13 24 13 12Z")
    + line("M13 11Q11 21 7 22", gold) + gleam(12, 11.5, 2.2),
  floorTop: line("M4 9A8.5 8.5 0 0 1 20 8M20 15A8.5 8.5 0 0 1 4 16", tint, 2.6)
    + fill("M22 2V10L14 9ZM2 22V14L10 15Z", gold),

  // 理論。葉脈、果実、配合を覚えるレシピ帳。
  gauge: fill("M5 3H19C19 9 15 9 14 12C15 15 19 15 19 21H5C5 15 9 15 10 12C9 9 5 9 5 3Z")
    + fill("M7 5H17L12 11ZM7 20L12 15L17 20Z", shade)
    + line("M4 2H20M4 22H20", gold, 2.2),
  leaf: fill("M5 18C1 6 12 5 16 5Q20 4 22 1C23 14 16 22 5 18Z")
    + fill("M5 18L19 6Q18 19 5 18Z", shade)
    + line("M2 22Q9 13 18 7M9 14 10 9M12 12 17 13", light),
  tongue: fill("M12 8C2 3-1 13 6 21Q8 24 12 22Q16 24 18 21C25 13 22 3 12 8Z")
    + fill("M12 6Q12 0 19 1Q18 6 12 6Z", gold)
    + line("M12 8 9 3", gold, 2) + line("M6 14Q6 10 9 10", light, 2),
  coal: fill("M2 13L8 10 14 13V19L8 22 2 19ZM10 5L16 2 22 5V11L16 14V11L10 8Z")
    + line("M2 13 8 16 14 13M8 16V21M11 5 16 7 21 5M16 7V11", shade)
    + line("M3 12 8 10M11 4 16 2", gold),
  exp: fill("M1 6Q6 5 11 9V22Q6 18 1 19ZM23 6Q18 5 13 9V22Q18 18 23 19Z")
    + line("M4 11 8 13M16 13 20 11M4 15 8 17M16 17 20 15", shade)
    + fill("M12 8Q12 1 18 1Q18 5 12 8ZM11 7Q6 7 6 2Q11 2 11 7Z", gold),
  floorMatch: line("M12 3A9 9 0 1 0 21 12", tint, 2.7)
    + line("M12 8A4 4 0 1 0 16 12M12 12 20 4", gold, 2)
    + fill("M15 9Q14 2 23 1Q23 9 15 9Z", gold),

  // 色のマスは、灰をかぶった角炭の割れ目に盤と同色の光が差す。
  gate: fill("M2 6L12 1 22 6V18L12 23 2 18Z", shade)
    + fill("M2 6L12 1 22 6 12 11Z", "#a7a1a6")
    + fill("M12 11L22 6V18L12 23Z", "#30273e")
    + line("M2 6L12 1 22 6V18L12 23 2 18V6L12 11 22 6M12 11V23", tint, 2)
    + line("M2 6 12 11 22 6M12 11V19M5 8 7 13 5 15 7 20M20 7 16 14 19 15 16 20", light, 1.3),
};

export function emberMotif(node) {
  const emblem = node.kind === "gate" ? motifs.gate : node.kind === "stat" ? motifs[node.perk] : "";
  return emblem ? `<svg class="vb-motif" viewBox="0 0 24 24" aria-hidden="true"><g stroke="none" fill="none">${emblem}</g></svg>` : "";
}
export const emberAccent = {
  minto: "#77efd2", hiyori: "#ffab98", tsumugi: "#ff8fb1",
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

// 中央は全ての道の起点。取得するマスとは異なる火の紋を置く。
export const emberHub = `<span class="hub" aria-hidden="true">${emberEmblem}</span>`;

// 盤の外で数字を作らない、描画専用の粒。大きな柄や配色はどちらの入口も同じ。
export function emberDust(root) {
  for (let i = 0; i < 16; i++) {

    const mote = document.createElement("i");
    mote.style.cssText = `left:${(i * 29.37) % 100}%;top:${(i * 18.73) % 100}%;animation-delay:-${i % 11}s;animation-duration:${7 + i % 8}s`;
    root.append(mote);
  }
}
