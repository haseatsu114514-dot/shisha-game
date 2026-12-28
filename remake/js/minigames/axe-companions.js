// 練習用の相棒と対戦用の立ち絵。物語や関係の進行は扱わない。
import { suddenDeathWinner } from "./axe-match.js";
// Lists are picked by throw number, so a line never flickers between frames.
export const COMPANIONS = {
  adam: { name: "アダム", portraitKey: "adam", faces: ["normal", "smile", "intense"],
    focus: { normal: [448, 330], smile: [448, 330], intense: [448, 330] } },
  // focus: face center per expression, in the 896x1200 sprite. The poses lean, so one crop would jump.
  // ひよりの一言の改行は文の切れ目。縦の投げでは最初の一文だけを短く出す（axe.js の shortHiyori）。そのまま出す時は空白1つに見える。
  hiyori: { name: "ひより", portraitKey: "hiyori", faces: ["axe_normal", "axe_laugh", "axe_shout"],
    focus: { axe_normal: [432, 322], axe_laugh: [372, 322], axe_shout: [380, 322] },
    before: ["狙いを決めたら、ひと息で\n焦らなくていいよ", "青い小さな的、狙ってみる？ 宣言してからね", "次、どう狙う？ 見てるね",
      "肩の力、抜いて\n斧に任せるくらいでいいの", "白い刃先を見て\n狙えそうなら投げてみて"],
    call: ["キルショット\n小さいけど、当たれば大きいね", "青を宣言\n見てるこっちまで息が止まりそう……"],
    bull: ["真ん中\nうん、今のきれいだった", "ど真ん中\n木が、斧を待ってたみたい", "えっ、すごっ！ ……こほん\n……見事ね"],
    hit: ["ちゃんと刺さったね\n……次も見てる", "いい音……\n刺さる音って、落ち着くね", "うん、悪くない\n次はもう少し中へ"],
    killshot: ["よっしゃ！ ……こほん\n今の、すごかったね", "うおっ、青に命中！ ……失礼\n……鮮やかね"],
    "killshot-miss": ["惜しい\n宣言した一投は青い的だけが得点なんだね", "青、遠かったね\nでも宣言した勇気は好き"],
    miss: ["もう少しだったね\n次の一投、いこう", "的の外\n狙いは、ほんの少しだけ内側へ"],
    drop: ["板の外に落ちちゃった\nもう少し内側へ", "斧、落ちちゃったね\n次はきっと刺さるよ"],
    streak: ["連続で高得点\n今、流れが来てるよ", "ちょっ、止まらないじゃん！ ……こほん\n……続けて"],
    last: ["最後の一投\n深呼吸して、好きに投げて", "ラスト\nここで決めたら、かっこいいよ"],
    switch: ["後半\n的を交代だね\n板の木目、さっきと違う", "折り返し\n閉じてた赤も、また開くよ"],
    closed: ["そこ、もう使った円\n開いてる赤を探そう", "閉じた5に触れちゃった\n次は別の赤へ"],
    bonus: ["落下のぶん、宣言が1回増えたね\n追加分は前の宣言と反対の高さだよ", "もう1回、青を狙える\n落ちた甲斐があったかも"],
    summary: { great: "すごかった\n見てるだけで、心臓が忙しかった", good: "楽しかった\n見てるだけで、私のほうが消えかけたけど……",
      again: "刺さる音、まだまだ聞きたいな\nまたやろう" } },
  // Read the registered owner of this adopted SHISHARK art, across ID renames.
  shark: { name: "サメちゃん", titleSuffix: "_01_shishark_test_run.png", faces: ["normal", "smile", "excited"],
    focus: { normal: [458, 398], smile: [458, 398], excited: [452, 398] },
    before: ["お主の番じゃ。わしはここで見ておるぞ", "青い的は先に宣言するのじゃな。忘れるでないぞ", "どこを狙うのじゃ？ お主の好きなところでよいぞ",
      "肩に力が入っておるぞ。深呼吸じゃ、深呼吸", "白い印に注目じゃ。刃が当たる所を示しておるぞ"],
    call: ["おお、キルショットか！ わしもよく見ておくのじゃ", "青を狙うとは強気じゃのう。わしは好きじゃぞ"],
    bull: ["真ん中じゃ！ お主、上手いのう", "ど真ん中じゃ！ サメの歯より鋭いのう"],
    hit: ["ちゃんと刺さったのう。わしまで嬉しくなるぞ", "よい音じゃ。次は赤い的か、青いキルショットかのう"],
    killshot: ["あの小さい的に当てたのか！ すごいのじゃ！", "見事じゃ！ コロちゃんも拍手しておるぞ"],
    "killshot-miss": ["惜しいのう。青い的だけが得点になるのじゃな", "むむ、青は小さいのう。じゃが狙いは悪くないぞ"],
    miss: ["むう、惜しかったのじゃ。もう一度やってみようぞ", "的の外じゃ。少し内側へ寄せてみるのじゃ"],
    drop: ["板の外じゃな。もう少し内側を狙うのじゃ", "むむ、落ちたのう。次はきっと刺さるのじゃ"],
    streak: ["連続じゃ！ お主、今は波に乗っておるのう", "止まらんのう！ サメの群れのような勢いじゃ"],
    last: ["最後の一投じゃ。お主の好きに投げるがよい", "ラストじゃな。わしはここで見届けるぞ"],
    switch: ["後半じゃ！ 的を交代するのじゃな", "折り返しじゃ。赤もまた開くぞ、気を楽にな"],
    closed: ["そこはもう閉じた円じゃ。開いておる赤を狙うのじゃ", "むむ、閉じた5に触れたのう。別の赤へ行くのじゃ"],
    bonus: ["落ちた分、宣言が増えたのじゃ。追加分は前の宣言と反対の高さじゃぞ", "もう1回青を狙えるのじゃ。サメは転んでもただでは起きぬ"],
    summary: { great: "お主、見事じゃった！ わしは鼻が高いぞ", good: "お主と遊ぶのは楽しいのう。また付き合ってほしいのじゃ",
      again: "お主、気を落とすでないぞ。次はきっと刺さるのじゃ" } },
};
/** Fractions of the sprite that should sit at the icon's center. */
export function portraitFocus(id, face) {
  const [x, y] = COMPANIONS[id]?.focus?.[face] || [448, 330];
  return { x: x / 896, y: y / 1200 };
}
const pick = (list, n) => Array.isArray(list) ? list[n % list.length] : list;

/** context: { heat, last, grade } from the caller; all optional and read-only. */
export function reaction(id, phase, shots, called, context = {}) {
  const companion = COMPANIONS[id];
  if (!companion) throw new RangeError("Unknown axe companion");
  const n = shots.length;
  if (phase === "summary") return { text: companion.summary[context.grade || "again"] || companion.summary.good, face: companion.faces[1] };
  const last = phase === "result" ? shots.at(-1) : null, outcome = last?.outcome || null;
  const streak = outcome && ["hit", "bull"].includes(outcome) && context.heat >= 2;
  const closed = outcome === "miss" && last?.zone?.kind === "closed";
  const bonus = (outcome === "drop" || last?.stuck === false) && context.bonus;
  const text = streak ? pick(companion.streak, n - 1) : closed ? pick(companion.closed, n - 1) : bonus ? pick(companion.bonus, n - 1)
    : outcome ? pick(companion[outcome], n - 1)
    : called ? pick(companion.call, n) : context.switching ? pick(companion.switch, n) : context.last ? pick(companion.last, n) : pick(companion.before, n);
  const face = outcome === "killshot" || streak ? companion.faces[2]
    : outcome === "bull" ? companion.faces[1] : companion.faces[0];
  return { text, face };
}

/** Match lines come from data/dialogue/axe_versus.json, never story flags. */
export function matchReaction(lines, phase, match, actor, pending, called, context = {}) {
  const p = match.player.reduce((sum, shot) => sum + shot.score, 0);
  const o = match.opponent.reduce((sum, shot) => sum + shot.score, 0);
  let key;
  if (phase === "summary") key = p === o ? ({ player: "player", opponent: "opponent" }[suddenDeathWinner(match.suddenDeath || [])] || "draw") : p > o ? "player" : "opponent";
  else if (actor === "opponent") key = context.suddenDeath ? (phase === "result" ? (pending?.score ? "sudden-hit" : "sudden-miss") : "sudden-call")
    : phase === "result" ? match.opponent.at(-1)?.outcome
    : pending?.called ? "call" : match.opponent.length === 9 ? "last" : "before";
  else if (context.suddenDeath) key = phase === "result" ? (match.suddenDeath.at(-1)?.player?.score ? "sudden-player-hit" : "sudden-player-miss") : "sudden";
  else if (phase === "result" || called) {
    if (!context.versusOnly) return reaction("hiyori", phase, match.player, called, context);
    key = phase === "result" ? "player-" + (match.player.at(-1)?.outcome || "miss") : "player-call";
  }
  else if (match.player.length === 9) key = "player-last";
  else if (context.switching) key = "switch";
  else key = p === o ? "level" : p - o >= 10 ? "big-behind" : o - p >= 10 ? "big-ahead" : p > o ? "behind" : "ahead";
  const faces = context.faces || ["axe_normal", "axe_laugh", "axe_shout"];
  return { text: lines[key] || lines.before,
    face: ["killshot", "sudden-hit"].includes(key) ? faces[2] : ["bull", "player", "opponent", "draw", "big-ahead", "sudden-player-hit"].includes(key) ? faces[1] : faces[0] };
}
