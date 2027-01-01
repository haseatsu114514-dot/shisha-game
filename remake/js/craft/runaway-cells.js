// 蒸らしの被弾は既存の蒸らしスコアにだけ反映する。ここでは盤面上の危険だけを追加する。
export const RUNAWAY_TUNING = Object.freeze({ minHeat: .045, maxHeat: .09, leafDamage: 1 });
// 被弾回数そのものは蒸らしの採点・集中・表示に共用。吸い出しの盤面にだけ倍率を掛ける。
export const RUNAWAY_CELLS_PER_HIT = 2;
export const RUNAWAY_HIT_GUIDE = `被弾1回で吸い出しに暴走マス${RUNAWAY_CELLS_PER_HIT}個`;
// 被弾回数と暴走マス数の通知時間（ミリ秒）。縦画面はカウントダウン明けから数える（VCP02）。
export const RUNAWAY_ALERT_MS = 4000;
export const runawayDesign = () => {
  // VMテスト等の素の実行環境では URLSearchParams が無いことがある。その時は既定の a に倒す。
  const search = typeof URLSearchParams === "function"
    ? new URLSearchParams(globalThis.location?.search || "").get("runawayDesign") : null;
  return ["a", "b", "c", "d", "e", "f", "g", "h", "i"].includes(search) ? search : "a";
};

/**
 * 虹を除き、良い色（白金→緑）の外側（虹から遠い側）から順に変える（2026-12-07 オーナー決定）。
 * 良い色を使い切った残りは、虹に近いマスから順に変える。虹がまだ盤に無い時は、虹の温度へ向かう側の端
 * （温める必要があれば右＝上げ吸い、冷ます必要があれば左＝下げ吸い）を虹の代わりにする（toward: 0＝左端の外・1＝右端の外）。
 * 一番低い温度と一番高い温度の両端に分かれて出るのは変（2026-12-09 オーナー指摘「虹に近い方面に産まれて欲しい」）。
 */
export function chooseRunawayCells(hits, count, rainbow, platinum = [], green = [], toward = null, edges = null, roomMatch = false) {
  const perHit = roomMatch ? 1 : RUNAWAY_CELLS_PER_HIT;
  const n = Math.min(count, Math.max(0, Math.floor(Number(hits) || 0)) * perHit);
  if (!n) return [];
  const middle = rainbow ? (rainbow[0] + rainbow[1]) * count / 2 : Number.isFinite(toward) ? toward * count : count / 2;
  const isRainbow = i => !!rainbow && (i + .5) / count >= rainbow[0] && (i + .5) / count < rainbow[1];
  const isPlatinum = i => platinum.some(([from, to]) => (i + .5) / count >= from && (i + .5) / count < to);
  const isGreen = i => green.some(([from, to]) => (i + .5) / count >= from && (i + .5) / count < to);
  // 虹がまだ無いと、4被弾で上げ吸い（または下げ吸い）の8マスが全滅する。
  // 必要な側のキープ寄り2マスだけを最後に回す。レッスンも実際の区切りを使い、個数は減らさない。
  const edge = !roomMatch && !rainbow && edges && (toward === 0 || toward === 1) ? Math.round(edges[toward] * count) : null;
  const last = i => edge !== null && (toward === 1 ? i >= edge && i < edge + 2 : i < edge && i >= edge - 2);
  const tier = i => last(i) ? 3 : isPlatinum(i) ? 0 : isGreen(i) ? 1 : 2;
  const distance = i => Math.abs(i + .5 - middle);
  return Array.from({ length: count }, (_, i) => i).filter(i => !isRainbow(i))
    .sort((a, b) => tier(a) - tier(b)
      || (tier(a) < 2 ? distance(b) - distance(a) : distance(a) - distance(b)) || a - b).slice(0, n);
}

/** 左右の温度変化は固定値の通常吸引を使わず、毎回独立して抽選する。 */
export function runawayHeat(at, roll = Math.random()) {
  const magnitude = RUNAWAY_TUNING.minHeat + Math.max(0, Math.min(1, roll))
    * (RUNAWAY_TUNING.maxHeat - RUNAWAY_TUNING.minHeat);
  return at >= .5 ? magnitude : -magnitude;
}

const HAZARD_DEFS = `<defs><pattern id="runaway-hazard" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#f5c518"/><rect width="5" height="10" fill="#141414"/></pattern></defs>`;

let sectorCall = 0;

export function runawaySectors(cells, count, sector, point, radius, design = "a") {
  const symbol = design === "b" ? "✕" : design === "c" ? "⚡" : design === "f" ? "⚠"
    : ["e", "g", "h", "i"].includes(design) ? "" : "!";
  const uid = `rw${++sectorCall}`;
  // 枠線や印が隣のマス（特に虹）へはみ出さないよう、マスの形そのもので切り抜く（2026-12-07 オーナー指摘）
  const clips = cells.map(i => `<clipPath id="${uid}-clip-${i}"><path d="${sector(i / count, (i + 1) / count)}"/></clipPath>`).join("");
  const body = cells.map((i, order) => {
    const from = i / count, to = (i + 1) / count, mid = (from + to) / 2;
    const [x, y] = point(mid, radius);
    let extra = "";
    if (design === "g") {
      extra = [.32, .5, .68].map(f => {
        const [cx, cy] = point(from + (to - from) * f, radius);
        return `<circle class="runaway-dots" cx="${cx}" cy="${cy}" r="1.7"/>`;
      }).join("");
    } else if (design === "h") {
      const pts = [[-.3, -5.5], [-.06, 1], [.1, -2], [.3, 5]].map(([df, dr]) => point(mid + df / count, radius + dr).join(",")).join(" ");
      extra = `<polyline class="runaway-crack" points="${pts}"/>`;
    } else if (design === "i") {
      extra = `<path class="runaway-innerframe" d="${sector(from, to)}"/>`;
    }
    // 印の向きは虹の星と同じく、マスの角度（放射方向）に合わせてマスごとに変える（2026-12-07 オーナー指示）
    const tilt = ((mid - .5) * 180).toFixed(1);
    return `<g class="pull-runaway-cell" data-cell="${i}" style="--runaway-order:${order}" clip-path="url(#${uid}-clip-${i})">
      <path class="runaway-fill" d="${sector(from, to)}"/>
      <path class="runaway-border" d="${sector(from, to)}"/>
      ${extra}
      <text class="runaway-symbol" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" transform="rotate(${tilt} ${x} ${y})">${symbol}</text>
    </g>`;
  }).join("");
  return `<defs>${clips}</defs>` + (design === "d" ? HAZARD_DEFS + body : body);
}
