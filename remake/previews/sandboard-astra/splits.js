// 直近の完走だけをこの画面内で保持。中断・練習・コース変更では比較しない。
export function createSplits() {
  let reference, times, delta, until;
  function reset(retry) {
    if (!retry) reference = null;
    else if (times?.length === 4) reference = times;
    times = [];
    delta = null;
    until = 0;
  }
  function update(g) {
    if (!g.rival || times.length === 4) return;
    const i = times.length;
    if (i === 3 ? !g.finished : g.z < g.course.length * (i + 1) / 4) return;
    // 順位表と同じ0.1秒単位で丸めてから引く。
    times.push(Math.round(g.t * 10));
    if (!reference) return;
    delta = times[i] - reference[i];
    until = g.t + 2.4;
  }
  return {
    reset, update,
    current: t => t < until ? delta : null,
    get finish() { return times.length === 4 ? delta : null; },
  };
}

export function difference(delta) {
  return delta === 0 ? "前回と同じ" : "前回比 " + (delta < 0 ? "−" : "+") + (Math.abs(delta) / 10).toFixed(1) + "秒";
}
