// 作業中の制作ランク（本編の右上の札）を、水煙VSの結果と同じ点と境目で動かす。
// 未着手は START 点。完成品質の見込みを穴・炭・蒸らしで分けて積み、吸い出しで実際の品質に置き換える。
import { VS_FLOORS } from "./rules.js";
import { GRAZE_LIMIT, grazeProgress, grazeReport, grazeScore } from "./graze.js";

const START = 45, SHARE = 20; // 5項目（穴・炭・完成品質・蒸らし・吸い出し）を同じ重みで平均する
const gain = (score, progress = 1) => Number.isFinite(score) ? SHARE * (score - START * progress) / 100 : 0;
const FULL = gain(100);

function steamGain(cs, live, roomMatch) {
  if (roomMatch) {
    if (live?.step !== "steam") return gain(cs.steam?.score);
    const elapsed = cs.steamLive?.elapsed ?? live.progress;
    return gain(live.score * elapsed, elapsed);
  }
  if (live?.step !== "steam") return gain(grazeScore(cs.steam?.score, cs.steam?.grazes));
  const { elapsed = live.progress, grazes } = cs.steamLive ?? {};
  const score = grazeScore(live.score, grazes);
  // 45点以下で経過を早めると逆に下がる。ここでは蒸らしの加点だけを効かせる。
  const progress = score > START ? grazeProgress(elapsed, grazes) : elapsed;
  return gain(score * progress, progress);
}

/** quality は、その吸い出しで仕上げた一台の完成品質（0〜100）を返す。 */
export const versusRank = (quality, roomMatch = false) => ({
  floors: VS_FLOORS,
  ...(!roomMatch && { grazeLimit: GRAZE_LIMIT, steamReport: grazeReport }),
  // 穴あけや炭焼きで曲が進むよう、CとBで切り替える。
  musicBand: grade => grade === "D" ? 0 : grade === "C" ? 1 : 2,
  parts(cs, live = null) {
    // 点は0〜100、gain の第1引数は「出来×進み具合」。焦げ・冷め・香り切れは結果と同じ0点。
    const estimateFor = points => roomMatch ? 0 : Math.max(0, points) / 3;
    const withEstimate = points => points + estimateFor(points);
    const best = { holes: withEstimate(FULL), heat: withEstimate(FULL), steam: withEstimate(FULL), pull: 2 * FULL };
    if (cs.failed) return { earned: { base: 0 }, best, possible: 100 };
    const of = key => live?.step === key;
    const heat = cs.heatLive;
    const draw = of("shisha") ? live : cs.pullDone && cs.pull ? { pull: cs.pull, progress: 1 } : null;
    const foil = of("holes") ? gain(live.score * live.progress, live.progress) : gain(cs.holes?.score);
    // 炭は一個ごとに、取った数の割合を掛けた点が入っている。
    const coal = heat ? gain(heat.score, heat.timings.filter(Boolean).length / heat.count) : gain(cs.heat?.score);
    const dodge = steamGain(cs, live, roomMatch);
    // 失敗を二重に引かない。見込み分はゲージの残り幅からも外し、提供時は従来の5項目の平均に戻す。
    const estimate = estimateFor(foil) + estimateFor(coal) + estimateFor(dodge);
    best.pull -= estimate;
    let pull = 0;
    if (draw) {
      const { progress, pull: result } = draw;
      const finished = quality({ ...cs, pull: result });
      pull = roomMatch
        ? gain(result.score * progress, progress) + gain(finished * progress, progress)
        : (gain(result.score) + gain(finished) - estimate) * progress;
    }
    return {
      earned: {
        base: START,
        holes: withEstimate(foil), heat: withEstimate(coal), steam: withEstimate(dodge),
        pull,
      },
      best, possible: 100,
    };
  },
});
