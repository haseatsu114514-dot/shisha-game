// 票を取れなかった相手に絞り、同じ技術点単位で一番響いた要因を一つ返す。
// 点数・好物・勝敗はここで判定し直さない。画面とコンティニューで同じ助言を使う。
import { GENRES } from "../core/flavor-genres.js";
import { drawCenter, drawLabel, drawPoints, drawTarget } from "../core/judge-preferences.js";
import { drawResistance } from "../craft/draw-feel.js";
import { availableHoleTemplates } from "../craft/holes_templates.js";
import { WATER } from "../craft/water.js";
import { noteStoryLoss } from "./story-review.js";
import { favoriteTaste, needsMoreStoryWork } from "./rules.js";

const parts = {
  holes: ["穴あけ", "輪と◆で「刺す」 針先の「今離す」で離そう"],
  heat: ["炭焼き", "白く光った炭からすぐ取ろう"],
  steam: ["雑念回避", "囲まれる前にリフレッシュしよう"],
  pull: ["吸い出し", "温度計が虹に入ったら提供しよう"],
  quality: ["完成品質", "温度計の虹を狙って仕上げよう"],
};

export function failureHint(reason) {
  const [cause, action] = {
    burnt: ["焦げてしまった…", "熱い時は左の青で「吸う」"],
    cold: ["冷めてしまった…", "右のオレンジで「吸う」"],
    leaf: ["香りが抜けてしまった…", "赤い葉が残るうちに提供しよう"],
  }[reason] ?? ["提供できなかった", "葉と温度を見て 早めに提供しよう"];
  return { cause, action };
}

export function workHint(steps = {}, other, note) {
  // ストーリーは伸びしろ、対戦では相手に差をつけられた工程を優先。
  const gap = key => (other?.[key] ?? 100) - steps[key];
  const key = Object.keys(parts).filter(k => Number.isFinite(steps[k])).sort((a, b) => gap(b) - gap(a))[0];
  if (!key || gap(key) < .05) return { cause: "技術点は僅差", action: "一つずつ工程の点を伸ばそう" };
  const points = value => Number(value.toFixed(1)) + "点";
  const praise = note && steps.heat === 100 ? "炭は満点！ " : "";
  if (note) {
    if ((key === "holes" || key === "steam" && note.refreshed) && note.size < note.timing && note.size < steps[key]) {
      return { cause: praise + "穴径の揃い" + Math.round(note.size) + "%", action: "「今離す」で離して 穴の大きさを揃えよう" };
    }
    if (key === "steam" && note.refreshed) {
      return { cause: praise + "雑念回避" + points(steps.steam), action: "小さく動いて 雑念の隙間を抜けよう" };
    }
    if ((key === "pull" || key === "quality") && (note.under || note.over)) {
      return note.under ? { cause: praise + "仕上がりがぬるめ", action: "次は右のオレンジで吸って 虹に近づけよう" }
        : { cause: praise + "仕上がりが熱め", action: "次は左の青で吸って 虹に近づけよう" };
    }
  }
  const [label, action] = parts[key];
  const cause = praise + label + " " + points(steps[key]) + (other ? " ／ 相手 " + points(other[key]) : "");
  return { cause, action };
}

// 選択画面と同じ小穴の予想で、狙った一人の吸い感が実際に上がる操作を探す。
function drawAdvice(guest, actual, { water, pack, total }) {
  const points = value => drawPoints(guest, drawLabel(value), value);
  const current = points(actual);
  const predict = (level, count) => points(drawResistance({ water: level, pack, holes: { total: count } }));
  if (total) {
    const choices = availableHoleTemplates().map(({ counts }) => Object.values(counts).reduce((a, b) => a + b, 0));
    const best = choices.filter(n => n !== total).map(n => ({ n, score: predict(water, n) }))
      .sort((a, b) => b.score - a.score)[0];
    if (best?.score > current + 1e-8) {
      return "水と詰め方はそのまま " + best.n + "穴を試そう";
    }
  }
  // 水量表示は小数点以下を切り捨てる。同じ表示の範囲で改善する適量だけを案内する。
  let best = current + 1e-8, target;
  for (let pct = Math.round(WATER.low * 100); pct < Math.round(WATER.high * 100); pct++) {
    const score = Math.min(predict(pct / 100, total), predict((pct + 1) / 100, total));
    if (score > best) { best = score; target = pct; }
  }
  if (target) return (total ? total + "穴" : "詰め方") + "のまま 水は" + target + "%を目安に";
  return "水と詰め方で 予想を三角に近づけよう";
}

export function lossHint(rows, craft, otherSteps, note) {
  // 見送りだけで決選になった時も、好みが合っているのに配合を変えさせない。
  if (!rows.length) return workHint(craft.steps, otherSteps, note);
  const total = axis => rows.reduce((sum, row) => sum + Math.max(0, row[axis]), 0);
  const axis = ["work", "taste", "feel"].sort((a, b) => total(b) - total(a))[0];
  if (axis === "work" || total(axis) < .05) return workHint(craft.steps, otherSteps, note);
  const { guest, tasteLoss, liked } = rows.reduce((a, b) => a[axis] >= b[axis] ? a : b);
  const who = guest.alias ?? guest.name;
  if (axis === "feel") {
    const actual = craft.resistance ?? drawCenter(craft.feel);
    const forecast = craft.forecast;
    // 予想の方が実際に高く採点される場合だけ、穴数を変えずに押し加減を直す。
    if (Number.isFinite(forecast) && drawPoints(guest, drawLabel(forecast), forecast) > drawPoints(guest, craft.feel, actual) + 1e-8) {
      const before = drawLabel(forecast);
      const shift = before === craft.feel ? (actual < forecast ? "軽め" : "重め") : craft.feel;
      return { guest, cause: who + "は「" + guest.feel + "」派　予想" + before + "→" + shift,
        action: actual < forecast ? "穴が広め　「今離す」ですぐ離そう" : "穴が浅め　「今離す」まで押そう" };
    }
    if (note) return { guest, cause: who + "は「" + guest.feel + "」派", action: drawAdvice(guest, actual, note) };
    const heavier = actual < drawTarget(guest);
    return { guest, cause: who + "は「" + guest.feel + "」派",
      action: guest.feel === craft.feel ? "吸い感を三角の位置に近づけよう"
        : heavier ? "穴を減らして重くしてみよう" : "穴を増やして軽くしてみよう" };
  }
  // 好物の名前は明かさず、少量だけ入っていた時は量を変えるきっかけを作る。
  if (craft.mix[guest.flavor] === 1) {
    return { guest, cause: who + "には香りが弱いかも", action: "1gだけ入れた葉を少し増やそう" };
  }
  // 味が満点でも相手の好物ボーナスや選手の補正で差がつくことがある。
  if (!tasteLoss) return { guest, cause: who + "の票は味の差", action: "好物のヒントをもう一度見よう" };
  const genre = GENRES[favoriteTaste(guest)].name;
  if (note?.supporter) {
    return { guest, cause: note.supporter + "から一票！", action: who + "には" + genre + "を少し増やそう" };
  }
  return { guest, cause: who + (liked ? "にはもう少し濃く" : "には味が合わないかも"),
    action: genre + "の割合を増やしてみよう" };
}

export function storyHint(votes, craft, rival, progress) {
  if (craft.failed) return failureHint(craft.failed);
  const note = noteStoryLoss(craft.mix, votes.ballots);
  const missed = votes.ballots.filter(v => v.winner !== "hajime");
  const rows = missed.map(guest => ({ guest, ...guest.loss, tasteLoss: guest.loss.taste }));
  if (!votes.playerVotes && !votes.rivalVotes && rows.every(r => r.tasteLoss === 0 && r.feel < 1)) {
    return { cause: "全員見送り・味は好評", action: "配合はそのまま 出来を磨こう" };
  }
  // 大きく負け、手持ちの葉をどう組んでも一票に届かない場合は、先に操作の助言を出す。
  if (rival && progress && !votes.playerVotes && votes.rivalVotes >= 2 && needsMoreStoryWork(rival, progress, votes.score, craft.steps)) {
    const hint = workHint(craft.steps, undefined, note);
    if (rows.some(row => row.tasteLoss >= 6)) hint.cause += "　味にも差";
    return hint;
  }
  // 完全勝利用の一票が遠くても、まず過半数に届くための改善を伝える。
  const gap = row => row.work + row.taste + row.feel;
  const needed = Math.floor(votes.ballots.length / 2) + 1 - votes.playerVotes;
  const closest = rows.sort((a, b) => gap(a) - gap(b)).slice(0, needed);
  // 蒸らしを出来と同じ点まで上げれば必要な票が取れる時は、その工程を案内する。
  if (closest.length && closest.every(row => row.steamLoss > 0 && row.steamLoss >= gap(row))) {
    return workHint({ steam: craft.steps.steam });
  }
  // 出来×は、好物と吸い感が満点でもこの人から一票をもらえない印。
  if (votes.ballots.length && votes.ballots.every(v => v.marks?.some(([label, mark]) => label === "出来" && mark === "×"))) {
    return workHint(craft.steps, undefined, note);
  }
  const supporter = votes.ballots.find(v => v.winner === "hajime");
  return lossHint(closest, craft, undefined, note && { ...note, supporter: supporter?.name });
}
