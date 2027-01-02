// 作業台から講評まで同じ配合オブジェクトを使う。配合やセーブ自体に工程・票を書き込まない。
const notes = new WeakMap();
let lastLoss;

export function noteStoryCraft(id, again, { mix, water, pack, holes, steam, pull, failed }) {
  const previous = again && lastLoss?.id === id ? lastLoss.ballots : null;
  lastLoss = null;
  if (failed) return;
  notes.set(mix, {
    id, previous, water, pack, total: holes?.skipped ? null : holes?.targets,
    size: holes?.sizeScore, timing: holes?.timingScore, refreshed: steam?.refreshesUsed > 0,
    under: pull?.under, over: pull?.over,
  });
}

export function noteStoryLoss(mix, ballots) {
  const note = notes.get(mix);
  if (note) lastLoss = { id: note.id, ballots };
  return note;
}

// 常連のあだ名は、そのままだと文に溶けて人の名前に見えないので「」で囲む。決勝の店主たちは、はじめの呼び方にする。
const called = ({ code, name }) => code ? `「${name}」` : name.endsWith("さん") ? name : name + "さん";

// 前回と今回の確定した票だけを見る。配合や工程のどれが効いたかは決めつけない。
export function retryThought({ mix, ballots, failed }) {
  const previous = notes.get(mix)?.previous;
  if (!previous || failed) return null;
  const pairs = ballots.map(now => ({ now, before: previous.find(v => v.id === now.id) })).filter(p => p.before);
  const mark = (vote, label) => vote.marks.find(([item]) => item === label)?.[1];
  const favorite = ({ now, before }) => mark(now, "好物") && !mark(before, "好物");
  const gained = pairs.filter(({ now, before }) => now.winner === "hajime" && before.winner !== "hajime");
  const pick = gained.find(favorite) ?? gained[0];
  if (pick) return `（今度は${called(pick.now)}が 俺に一票くれた！）`;
  const held = pairs.find(({ now, before }) => !now.winner && before.winner && before.winner !== "hajime");
  if (held) return `（${called(held.now)}が 今度は相手に入れずに見送りか）`;
  const hit = pairs.find(favorite);
  if (hit) return `（${called(hit.now)}の「好物」に 今度は◎がついた！）`;
  for (const label of ["吸い感", "味", "出来"]) {
    const better = pairs.find(({ now, before }) => mark(now, label) === "◎" && ["×", "△", "○"].includes(mark(before, label)));
    if (better) return `（${called(better.now)}が 今度は「${label}」に◎をくれた！）`;
  }
  return null;
}
