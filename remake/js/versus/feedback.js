// 票を取れなかった相手に絞り、同じ技術点単位で一番響いた要因を一つ返す。
// 点数・好物・勝敗はここで判定し直さない。画面とコンティニューで同じ助言を使う。
import { GENRES } from "../core/flavor-genres.js";
import { drawCenter, drawLabel, drawPoints, drawTarget } from "../core/judge-preferences.js";
import { favoriteTaste } from "./rules.js";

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

export function workHint(steps, other) {
  // ストーリーは伸びしろ、対戦では相手に差をつけられた工程を優先。
  const gap = key => (other?.[key] ?? 100) - steps[key];
  const key = Object.keys(parts).filter(k => Number.isFinite(steps[k])).sort((a, b) => gap(b) - gap(a))[0];
  if (!key || gap(key) < .05) return { cause: "技術点は僅差", action: "一つずつ工程の点を伸ばそう" };
  const [label, action] = parts[key];
  const points = value => Number(value.toFixed(1)) + "点";
  const cause = label + " " + points(steps[key]) + (other ? " ／ 相手 " + points(other[key]) : "");
  return { cause, action };
}

export function lossHint(rows, craft, otherSteps) {
  // 見送りだけで決選になった時も、好みが合っているのに配合を変えさせない。
  if (!rows.length) return workHint(craft.steps, otherSteps);
  const total = axis => rows.reduce((sum, row) => sum + Math.max(0, row[axis]), 0);
  const axis = ["work", "taste", "feel"].sort((a, b) => total(b) - total(a))[0];
  if (axis === "work" || total(axis) < .05) return workHint(craft.steps, otherSteps);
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
  return { guest, cause: who + (liked ? "にはもう少し濃く" : "には味が合わないかも"),
    action: genre + "の割合を増やしてみよう" };
}

export function storyHint(votes, craft) {
  if (craft.failed) return failureHint(craft.failed);
  const missed = votes.ballots.filter(v => v.winner !== "hajime");
  const rows = missed.map(guest => ({ guest, ...guest.loss, tasteLoss: guest.loss.taste }));
  if (!votes.playerVotes && !votes.rivalVotes && rows.every(r => r.tasteLoss === 0 && r.feel < 1)) {
    return { cause: "全員見送り・味は好評", action: "配合はそのまま 出来を磨こう" };
  }
  return lossHint(rows, craft);
}
