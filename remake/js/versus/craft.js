// 本編の作業台を一台だけ借りる。審査・報酬と保存は水煙VS側で行う。
import { config, state } from "../core/state.js";
import { maxStamina } from "../core/stats.js";
import { retireScreen } from "../core/ui.js";
import { imgFileUrl } from "../core/img-file.js";
import { newSession } from "../craft/session.js";
import { makeToServing } from "../craft/practice.js";
import { computeShisha, rivalCraftScore } from "../craft/score.js";
import { evaluationOf } from "../craft/feedback.js";
import { assistEffect } from "../craft/retry-assist-level.js";
import { drawLabel, drawResistance } from "../craft/draw-feel.js";
import { DRAW_LEVELS, onDrawScale } from "../core/judge-preferences.js";
import { markGenreTabs } from "./judges.js";
import { MIX_LIMIT, ONE_PAN } from "./rules.js";
import { versusRank } from "./rank.js";
import { mindPortraits } from "./duel-portraits.js";
import { createOpponent } from "./opponent.js";
import { createPartCall } from "./part-call.js";

// 本編で△になった操作があれば、再戦の前に一つだけ振り返る。味の正解は教えない。
export function retryTip(cs) {
  const tips = {
    holes: "ひし形で針を押し、金色で離そう",
    heat: "炭は白く光った順に取ろう",
    steam: "囲まれる前にリフレッシュを使おう",
    pull: "温度計が虹に入ったら提供しよう",
  };
  const weak = Object.keys(tips).filter(id => {
    const step = cs[id];
    return !step?.skipped && Number.isFinite(step?.score) && evaluationOf(step.score).kind === "bad";
  });
  weak.sort((a, b) => cs[a].score - cs[b].score);
  return tips[weak[0]];
}

// 水・詰め方・穴はそれぞれ吸い感を動かし、三つの合計が仕上がりになる。どれが正解とは言わず、今の合計と好きな人数だけを伝える。
function coachFor(cs, { first, retry, judges, avatar }) {
  const free = !!avatar;
  const fans = label => {
    const n = cs.drawWants[DRAW_LEVELS.indexOf(label)].length;
    if (free) return `好みが合うのは${n}人`;
    if (n) return first ? `好みが合うのは${n}人です♪` : `好みが合うのは${n}人だ`;
    return first ? "好みが合う人はいませんね〜" : "好みが合う人はいないな";
  };
  const mixTip = free ? "ハートは常連の好み" : first ? "ハートは好きな味！ 王冠がイチ押しですッ♪"
    : "ハートは好きな味。タブで絞り込もう";
  function lesson(brief, instructions, compact = retry) {
    const lines = compact ? [[instructions[0][0], brief]] : instructions;
    const steps = lines.map(([target, say], i) => i === lines.length - 1 ? { target, say }
      : { target, say, skippable: true, startLabel: "とばす" });
    return { brief, steps, detail: steps.map(s => s.say).join("。") };
  }
  const lessonHelp = {
    water: lesson(free ? "「注ぐ」を長押し。点線の間で指を離そう" : first ? "点線の間で指を離すッ！ 多ければ「こぼす」！" : "点線の間まで「注ぐ」。多ければ「こぼす」だ", [
      ["band", first ? "黄色い点線の間が適量です♪ 多いほど、重い吸い感ですッ！" : "水が多いほど吸い感は重くなる"],
      ["suction", first ? "三角の印に近いほど、審査員好みの吸い感ですッ♪" : "三角の印に近いほど、審査員好みの吸い感だ"],
      [() => judges.button, first ? "審査員の好みを見たい時は、ここですッ！" : "審査員の好みは、ここでいつでも見られる"],
      ["hold", first ? "「注ぐ」も「こぼす」も長押しですッ！ 離すと止まります" : "長押しで注ぐ。多ければ少しこぼそう"],
    ]),
    mix: lesson(mixTip, free ? [
      ["shelf", "葉を押すと1g。箱の印は味の系統。合計12gにしよう"],
      ["genres", "ハートは常連の好み。系統を押すと棚を絞れる"],
      ...(avatar.mixEdge ? [["summary", "▲は得意、▼は苦手。差が6gを超えると、味に補正がつく"]] : []),
      ["summary", `最大${MIX_LIMIT}種類。内訳で葉を選んで、−で0gにすると外せる`],
    ] : [
      ["shelf", first ? "葉を押すと1g！ 箱の印が、味の種類ですよ〜♪" : "葉を押すと1g。箱の印が味の種類だ"],
      ["genres", mixTip],
      ["selected", first ? `最大${MIX_LIMIT}種類！ ＋と−で合計12gですッ！` : `${MIX_LIMIT}種類まで。＋と−で合計12gにしよう`],
    ], retry && !free),
    pack: lesson(free ? "ふんわり詰めると軽く、密にすると重くなる" : first ? "水と詰め方と穴、三つの合わせ技ですッ！" : "吸い感は、水・詰め方・穴の合わせ技だ", [
      ["bowl", first ? "葉を入れる器のことを、ハガルって言うんですッ！" : "ハガルに葉を詰めよう"],
      ["cards", first ? "ふんわり詰めると軽く、密にすると重くなりますよ〜♪" : "ふんわり詰めると軽く、密にすると重くなる"],
      ["draw", first ? "金の輪が吸い感の予想ですッ！ 三角の印が狙い目ですよ〜♪" : "金の輪が予想。三角の印に近づけよう"],
    ]),
    holes: lesson(first ? "針と目印が重なったら押して、金色で離しますッ！" : "ひし形で押して金色で離そう", [
      [["cards", "foil"], first ? "穴が多いほど軽く、少ないほど重くなりますよ〜♪" : "まずは配置を選ぼう。穴が多いほど軽く吸える"],
      ["foil", first ? "針の輪がひし形に重なったら「刺す」を長押しですッ！" : "針の輪がひし形に重なったら押そう"],
      ["poke", first ? "ボタンが金色になったら離してくださいね〜♪" : "金色で離す。押す長さをそろえよう"],
    ]),
    heat: lesson(first ? "白く光ったらタッチですッ！" : "白く光った炭をタッチしよう", [
      ["coal", first ? "炭が白く光った瞬間に、タッチですッ！" : "白く光った瞬間にタッチしよう"],
      ["coals", first ? "早すぎても遅すぎてもダメ。三つとも焼きますよ〜♪" : "三つとも、光った順に取ろう"],
    ]),
    timer: lesson(first ? "3分・5分・8分から選んで開始ですッ！ 迷ったら5分ですよ〜♪" : "温度計を見て蒸らし時間を決めよう", [
      ["presets", first ? "3分・5分・8分から選べます。迷ったら5分ですッ！" : "3分・5分・8分から蒸らし時間を選ぼう"],
      ["thermo", first ? "長く蒸らすほど熱が入ります。温度計をよく見てくださいね〜♪" : "長く蒸らすほど熱が入る。温度計が目安だ"],
    ]),
    steam: lesson(first ? "ハートの白い丸を守ってくださいッ！" : "ハートの白い丸を守ろう", [
      ["core", first ? "ハートの白い丸に、雑念を当てないでくださいね〜♪" : "白い丸に雑念が当たると減点だ"],
      ["pad", first ? "スティックを指で動かして、よけるんですッ！" : "スティックを動かしてよけよう"],
    ]),
    pull: lesson(first ? "「吸う」で針を止めて、虹を狙いますッ！" : "「吸う」で針を止めて、虹を狙おう", [
      ["gauge", first ? "「吸う」で針を止めますッ！ 左で冷めて、右で温まります♪" : "左で冷めて、右で温まる。「吸う」で針を止めよう"],
      ["thermo", first ? "白い矢印が今の温度。 虹の帯が最適温ですッ！" : "白い矢印を虹の帯に合わせよう"],
      ["actions", first ? "2口から提供できます♪ 最適温で「提供する」ですッ！" : "2口から提供できる。虹に届いたら「提供する」だ"],
    ]),
  };
  let pickedFlavor, outsideShelf;
  const lessonCoach = {
    name: first ? "ココタン" : "はじめ",
    face: imgFileUrl(`ui/face_icons/new/face_${first ? "pakki" : "hajime"}.webp`),
    // 配合中だけ、選んだ葉の特徴を案内する。満量・種類の上限では入れ替えの操作を優先。
    get text() {
      if (cs.mixInfo || outsideShelf || !ONE_PAN.includes(pickedFlavor)) return;
      const amounts = Object.values(cs.mix).filter(Boolean);
      if (amounts.length < MIX_LIMIT && amounts.reduce((sum, g) => sum + g, 0) < 12) {
        return "OPは虹で提供すると高得点！\n虹は広く、金と緑は狭い";
      }
    },
    hint(id, step) {
      if (free && id === "mix" && step?.rule?.total > 0) {
        const { total, minimum, atLimit } = step.rule;
        if (outsideShelf && atLimit) return "内訳を選び「−」で0gに";
        if (total < minimum && atLimit) return "入れ替えは「−」で0gに";
        if (total < minimum) return `あと${minimum - total}g。葉を足そう`;
        if (pickedFlavor && !cs.mix[pickedFlavor]) return "内訳から1g減らそう";
        if (!avatar.mixEdge) return "12gぴったり！";
        const edge = avatar.mixEdge(cs.mix);
        return edge ? `味の補正　${edge > 0 ? "＋" : "−"}${Math.abs(edge)}点` : "味の補正　±0点";
      }
      if (id === "mix" && step?.rule?.total > 0) {
        const left = step.rule.minimum - step.rule.total;
        if (outsideShelf && step.rule.atLimit) {
          return first ? "内訳で外す葉を選んで、\n「−」で0gにしましょうッ！" : "内訳で外す葉を選んで、\n「−」で0gにしよう";
        }
        if (left > 0 && step.rule.atLimit) return first ? `${MIX_LIMIT}種類ですッ！ 入れ替えは−で0gに♪` : `${MIX_LIMIT}種類まで。入れ替えは−で0gにしよう`;
        if (left > 0) return first ? `あと${left}gで決定できますッ！` : `あと${left}g。葉を足そう`;
        if (pickedFlavor && !cs.mix[pickedFlavor]) {
          return first ? "入れ替えは内訳から！\n減らす葉を選んで「−」ですッ" : "内訳で減らす葉を選んで、\n「−」で1g空けよう";
        }
        return first ? "ぴったり12g！ 「決定」ですッ！" : "12gぴったり。この配合でいこう";
      }
      if (id === "pack" && step?.selected) {
        const now = drawLabel(drawResistance({ ...cs, pack: step.selected.value, holes: null }));
        if (free) return `この詰め方なら「${now}」。穴の数でも変えられるよ`;
        return first ? `水と詰め方で「${now}」ですッ！ 次の穴でも動きますよ〜♪` : `水と詰め方で「${now}」。穴でもう一度動かせるぞ`;
      }
      if (id === "holes" && step?.phase === "choose") {
        const [, done] = step.draw?.split("：") ?? [];
        if (done) return first ? `予想は「${done}」ですッ！\n${fans(done)}` : `予想は「${done}」。\n${fans(done)}`;
      }
      if (id === "holes" && step?.phase === "punch") {
        if (step.next === "next") return free ? "一周できた！ 次は内側へ" : first ? "一周できましたッ！ 次は内側です♪" : "一周できた。次は内側だ";
        if (step.next === "done") return first ? "全部あきました！ 出来はどうかな〜？" : "よし、穴のそろい具合を見よう";
        if (step.holes?.length && !step.ring?.filled) return first ? "次のひし形は内側ですよ〜♪" : "内側のひし形に針を合わせよう";
      }
      // 時計はゲーム内の時間。実際に雑念をよける秒数は本編タイマーの案内を使う。
      if (id === "timer" && step?.main && !step.disabled.start) {
        return step.main + (first ? "「スタート」ですッ！" : "温度の目安も見ておこう");
      }
      if (id === "pull" && step) {
        // 吸っている間は実際の手応え（暴走・会心を含む）を優先する。
        if (step.drawStatus) return step.drawStatus;
        if (step.canServe && step.tone === "optimal") {
          return first ? "虹に届きましたッ！ 「提供する」を押しましょう♪" : "虹に届いた！「提供する」で仕上げよう";
        }
        if (step.canServe && !step.canPull) {
          return first ? "吸い出しはここまでですッ！ 「提供する」を押しましょう" : "吸い出しはここまでだ。「提供する」で仕上げよう";
        }
        if (step.rainbowStops?.length) {
          if (step.completed && step.tone === "optimal") return first ? "そのまま虹の星でもう一口ですッ！" : "虹をキープ。星でもう一口だ";
          return first ? "虹の星に針が来たら「吸う」ですッ！" : "虹の星に針が来たら「吸う」を押そう";
        }
        // 右端の赤枠は暴走マス。温める側の色と取り違えないようにする。
        if (step.tone === "cool" || step.tone === "cold") return first ? "右のオレンジで「吸う」ですッ！" : "右のオレンジで吸って温めよう";
        if (step.tone === "hot" || step.tone === "danger") return first ? "左の青で冷ましましょうッ！" : "左の青で吸って、虹に近づけよう";
        if (!first) return null;
      }
      return lessonHelp[id]?.brief;
    },
  };
  function onMixSelection(id, hidden) { pickedFlavor = id; outsideShelf = hidden; }
  return { lessonCoach, lessonHelp, onMixSelection };
}

export async function runVersusCraft({ rival, again = false, judges, flavorIds, stats, first, retry, final = false, equipment, assistLevel = 0, stage, duelOpponent, avatar }) {
  // 専用ページの一時状態。連戦しても前の一台の疲労を持ち越さない。
  Object.assign(state.stats, stats);
  state.stamina = maxStamina();
  config.statEffectColors = false;
  // stepSetup が装備を検査する。VSの一時データに限り選んだ一式を貸し出す。
  state.owned = [...new Set([...state.owned, equipment.bowl, equipment.hms])];
  const cs = newSession(first ? "tutorial" : "practice");
  Object.assign(cs.equip, equipment);
  Object.assign(cs, {
    practiceKind: "versus", audienceIds: [], stage,
    retryAssist: assistLevel > 0, retryAssistLevel: assistLevel,
    previewDuel: !final, previewCup: final,
    orderFlavorIds: [...flavorIds], mixLimit: MIX_LIMIT,
    setupGenreTabs: tabs => markGenreTabs(rival.judges, tabs),
    rankModel: versusRank(craft => computeShisha(craft).craftQuality),
    judges: rival.judges,
    drawWants: DRAW_LEVELS.map(feel => rival.judges.filter(guest => guest.feel === feel).map(({ id }) => id)),
  });
  Object.assign(cs, coachFor(cs, { first, retry, judges, avatar }));
  if (avatar) {
    cs.duelTools = avatar.tools;
    cs.introPortrait = avatar.intro;
    // はじめだけはトング・ホース・吐煙の専用差分を使う。他の選手は登場時の原画から各工程に切り出す。
    if (avatar.id && avatar.id !== "hajime") {
      cs.craftPortrait = avatar.intro;
      cs.craftPortrait.dataset.character = avatar.id;
    }
    cs.lessonCoach.mixLabel = avatar.mixLabel;
    cs.lessonCoach.name = avatar.name;
    cs.lessonCoach.face = avatar.face;
    cs.mindPortraits = () => mindPortraits(avatar.id, avatar.face, cs.craftPortrait?.steam);
  }
  // 縦の作業台（looks/vertical/craft.js）が、上段とパートの見出しとして差し込む。
  const roomEnded = duelOpponent?.roomEnded;
  const opponent = cs.opponent = duelOpponent ?? createOpponent(rival, again, judges.button);
  const partCall = cs.partCall = createPartCall();
  try {
    // 部屋が閉じたら次の工程へ進めない。一時的な通信エラーは対象外。
    const checkCurrent = () => {
      if (roomEnded?.aborted) throw new DOMException("Room closed", "AbortError");
    };
    const served = await makeToServing(cs, { signal: roomEnded, checkCurrent,
      onStep: (step, craft) => opponent.react(step, craft) });
    if (!served) throw new Error("Versus craft interrupted");
    const shisha = cs.failed ? null : computeShisha(cs);
    const score = rivalCraftScore(cs, shisha, [cs.steam, cs.pull]);
    const resistance = onDrawScale(drawResistance(cs));
    const draw = shisha ? { feel: drawLabel(resistance), resistance } : { feel: null };
    // フリー対戦の審査へ渡すのは完成した一台だけ。攻略の補助や再挑戦情報は入れない。
    if (duelOpponent) return {
      mix: Object.fromEntries(Object.entries(cs.mix).filter(([, grams]) => grams > 0)),
      score, equipment, failed: !!cs.failed, ...draw,
      steps: { water: cs.waterResult?.score ?? null, pack: null, holes: cs.holes?.score ?? null,
        heat: cs.heat?.score ?? null, steam: cs.steam?.score ?? null, pull: cs.pull?.score ?? null },
    };
    // 再挑戦の補助。本編と同じく、減点の一部を審査でだけ大目に見る（出来の点とランクはそのまま）。
    const { reliefRate, reliefCap } = assistEffect(cs);
    return {
      mix: cs.mix, failed: cs.failed, tip: retryTip(cs),
      score, relief: Math.min(reliefCap, (100 - score) * reliefRate),
      ...draw,
    };
  } catch (error) {
    if (roomEnded?.aborted && error.name === "AbortError") return null;
    throw error;
  } finally {
    opponent.dispose();
    partCall.dispose();
    retireScreen();
  }
}
