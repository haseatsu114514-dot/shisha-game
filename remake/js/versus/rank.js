// 作業中の制作ランク（本編の右上の札）を、水煙VSの結果と同じ点と境目で動かす。
// まだの工程は START 点と見込むので、D から始まり、出来のよい工程ごとに上がる。全工程が済んだ点は結果画面と一致する。
import { VS_FLOORS } from "./rules.js";

const START = 45, SHARE = 20; // 5項目（穴・炭・完成品質・蒸らし・吸い出し）を同じ重みで平均する
const gain = (score, progress = 1) => Number.isFinite(score) ? SHARE * (score - START * progress) / 100 : 0;
const FULL = gain(100);

/** quality は、その吸い出しで仕上げた一台の完成品質（0〜100）を返す。 */
export const versusRank = quality => ({
  floors: VS_FLOORS,
  // VSは蒸らしまで満点でも78点（B）。穴あけや炭焼きで曲が進むよう、CとBで切り替える。
  musicBand: grade => grade === "D" ? 0 : grade === "C" ? 1 : 2,
  parts(cs, live = null) {
    // 点は0〜100、gain の第1引数は「出来×進み具合」。焦げ・冷め・香り切れは結果と同じ0点。
    const best = { holes: FULL, heat: FULL, steam: FULL, pull: 2 * FULL };
    if (cs.failed) return { earned: { base: 0 }, best, possible: 100 };
    const of = key => live?.step === key;
    const heat = cs.heatLive;
    const steam = of("steam") ? cs.steamLive?.elapsed ?? live.progress : 1;
    const draw = of("shisha") ? live : cs.pullDone && cs.pull ? { pull: cs.pull, progress: 1 } : null;
    return {
      earned: {
        base: START,
        holes: of("holes") ? gain(live.score * live.progress, live.progress) : gain(cs.holes?.score),
        // 炭は一個ごとに、取った数の割合を掛けた点が入っている。
        heat: heat ? gain(heat.score, heat.timings.filter(Boolean).length / heat.count) : gain(cs.heat?.score),
        steam: of("steam") ? gain(live.score * steam, steam) : gain(cs.steam?.score),
        pull: draw ? gain(draw.pull.score * draw.progress, draw.progress)
          + gain(quality({ ...cs, pull: draw.pull }) * draw.progress, draw.progress) : 0,
      },
      best, possible: 100,
    };
  },
});
