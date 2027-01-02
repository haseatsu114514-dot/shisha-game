// 本編の作業台を一台だけ借りる。審査・報酬と保存は水煙VS側で行う。
import { config, state } from "../core/state.js";
import { maxStamina } from "../core/stats.js";
import { retireScreen } from "../core/ui.js";
import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { LEAF_DAMAGE } from "../craft/flavor-life.js";
import { legacyRoom } from "../craft/versus-balance.js";
import { newSession } from "../craft/session.js";
import { makeToServing } from "../craft/practice.js";
import { refreshEffect, REFRESH_RECHARGE_SECONDS } from "../craft/steam.js";
import { RUNAWAY_HIT_GUIDE } from "../craft/runaway-cells.js";
import { storyDifficulty } from "./story-difficulty.js";
import { computeShisha, rivalCraftScore } from "../craft/score.js";
import { evaluationOf } from "../craft/feedback.js";
import { drawLabel, drawResistance } from "../craft/draw-feel.js";
import { DRAW_LEVELS, hasOppositeFans, onDrawScale } from "../core/judge-preferences.js";
import { markGenreTabs } from "./judges.js";
import { MIX_LIMIT, ONE_PAN, preference } from "./rules.js";
import { workHint } from "./feedback.js";
import { versusRank } from "./rank.js";
import { GRAZE_LIMIT, GRAZE_POINTS, grazeScore } from "./graze.js";
import { DUEL_LINES } from "./duel-lines.js";
import { makerPoses } from "./duel-poses.js";
import { castArt } from "./cast.js";
import { mindPortraits } from "./duel-portraits.js";
import { createOpponent } from "./opponent.js";
import { glintNewFlavor } from "./prize.js";
import { createPartCall } from "./part-call.js";

// 本編で△になった操作があれば、再戦の前に一つだけ振り返る。味の正解は教えない。
export function retryTip(cs) {
  const steps = {};
  for (const id of ["holes", "heat", "steam", "pull"]) {
    const step = cs[id];
    const score = id === "steam" && !cs.roomMatch ? grazeScore(step?.score, step?.grazes) : step?.score;
    if (!step?.skipped && Number.isFinite(score) && evaluationOf(score).kind === "bad") steps[id] = score;
  }
  if (Object.keys(steps).length) return workHint(steps).action;
}

// 水・詰め方・穴の合計が仕上がり。両端に好みが分かれた時は「普通」の効果も示す。
function coachFor(cs, { first, retry, judges, avatar, review = false }) {
  const voice = avatar && DUEL_LINES[avatar.id];
  const line = (key, intro, solo) => voice?.[key] ?? (first ? intro : solo);
  const prediction = label => {
    const n = cs.drawWants[DRAW_LEVELS.indexOf(label)].length;
    if (label === "普通" && hasOppositeFans(cs.drawWants)) return "「普通」ならみんなが吸いやすい";
    if (voice) return voice.predict(label, n);
    if (first) return n ? `「${label}」が好きな方は${n}人ですッ♪` : `「${label}」派はいませんね〜`;
    return n ? `「${label}」なら${n}人の好みに合うな` : `「${label}」派はいないか`;
  };
  const mixTip = line("mix", "まずはどの香りにします？", "どの香りからいこうか");
  const clearArea = Number.isFinite(refreshEffect(cs).radius) ? "周囲" : "全体";
  // 操作や得点は説明の見出しに置き、吹き出しには作り手の言葉を残す。
  function lesson(brief, instructions, compact = !review && (retry || !!voice)) {
    const lines = compact ? [[instructions[0][0], brief, instructions[0][2]]] : instructions;
    const steps = lines.map(([target, say, label], i) => i === lines.length - 1 ? { target, say, label }
      : { target, say, label, skippable: true, startLabel: "とばす" });
    return { brief, steps, detail: steps.map(s => [s.label, s.say].filter(Boolean).join("　")).join("\n") };
  }
  const legacy = legacyRoom(cs);
  const lessonHelp = {
    water: lesson(line("water", "お水は少しずつですよ〜♪", "水が多いほど吸いは重くなる"), [
      ["band", first ? "水が多いほど 重くなりますッ！" : "水が多いほど吸いは重くなる", "黄色い点線の間が適量"],
      ["suction", first ? "お好みは人それぞれですッ♪" : "みんなの好みを見ておこう", "三角は審査員の好み"],
      ["suction", first ? "少しずれても大丈夫ですよ〜♪" : "少しずれても大丈夫だ", "三角に近いほど高評価　隣も加点"],
      [() => judges.button, first ? "どんな味がお好きでしょう？" : "好きな味も確かめよう", "審査員の好みを表示"],
      ["hold", first ? "多ければ少しこぼしてね♪" : "多ければ少しこぼそう", "長押しで注ぐ・こぼす　離すと停止"],
    ]),
    mix: lesson(mixTip, [
      ["shelf", line("shelf", "全部で12gですッ！", "合わせて12gにしよう"),
        review && ONE_PAN.some(id => cs.mix[id]) ? "OPは虹で高評価　虹が広く金と緑は狭い" : "葉をタップで1g　箱の印は味"],
      ["genres", line("genres", "人気の味はどれでしょう？", "みんなはどんな味が好きかな"), "味で絞り込み　星は大人気"],
      ...(avatar?.mixEdge ? [["summary", "得意な香りを生かそう", "得意と苦手の差が6g超で味に補正"]] : []),
      [voice ? "summary" : "selected", first ? `最大${MIX_LIMIT}種類ですよ〜♪` : `${MIX_LIMIT}種類まで どの香りを残す？`, "内訳で選び ＋−で調整　0gで外す"],
    ], !voice && retry && !review),
    pack: lesson(line("pack", "水と詰め方と穴で決まりますッ！", "吸い感は水と詰め方と穴で決まる"), [
      ["bowl", first ? "葉を入れる器をハガルって言うんですッ！" : "ハガルに葉を詰めよう"],
      ["cards", cs.roomMatch ? "どんな吸い心地にしようか"
        : first ? "吸い感の決め手はお水です♪" : "吸い感の決め手は水だ", "ふんわりで軽く　密に詰めると重く"],
      ["draw", first ? "お客さんの好みに近づけましょう♪" : "客の好みに合わせよう", "金の輪は予想　三角は好み"],
    ]),
    holes: lesson(line("holes", "穴の大きさをそろえてね♪", "穴の大きさをそろえよう"), [
      [["cards", "foil"], first ? "穴が多いほど軽くなりますよ〜♪" : "穴が多いほど軽く吸える", "穴の配置を選択"],
      ["aim", first ? "針先をよく見てね♪" : "針先をよく見よう", "輪と◆が重なったら「刺す」を長押し"],
      ["hold", first ? "刺す深さをそろえてね♪" : "深さをそろえよう", "押し続けるほど穴が広がる"],
      ["release", first ? "サッと針を抜きましょうッ！" : "針はサッと抜こう", "「今離す」で離す　二重丸が標準"],
      ["over", first ? "深く刺しすぎないでね♪" : "深く刺しすぎないように", legacy ? "線が一周すると大穴" : "大穴は減点　連続成功もストップ"],
    ], false),
    heat: lesson(line("heat", "白く光った炭から取ってね♪", "白く光った炭から取ろう"), [
      ["coal", first ? "一瞬ですよ〜！" : "一瞬を見逃すな", "白く光った炭をタップ"],
      ["coals", first ? "三つとも焼きますよ〜♪" : "三つとも光った順に取ろう"],
    ]),
    timer: lesson(line("timer", "迷ったら8分ですッ！", "何分蒸らそう 迷ったら8分だな"), [
      ["presets", first ? "迷ったら8分ですッ！" : "何分蒸らそうか", "下の3分・5分・8分から選択"],
      ["thermo", first ? "長く蒸らすほど熱が入ります♪" : "長く蒸らすほど熱が入る", "温度計は蒸らし後の目安"],
      ["start", first ? "時間を決めたらスタートですッ！" : "決まったらスタートだ", "長く蒸らすほど回避も長くなる"],
    ]),
    steam: lesson(line("steam", "深呼吸して 集中ですッ♪", "落ち着いて 息を整えよう"), [
      ["core", first ? "心を乱されないでねッ！" : "気を散らさずにいこう", cs.roomMatch ? "被弾1回で吸い出しに暴走マス1個" : RUNAWAY_HIT_GUIDE],
      ["pad", first ? "すき間をすり抜けましょう♪" : "すき間を抜けよう", "盤面かスティックをドラッグ　白丸を守る"],
      ["precision", first ? "小さく動くのもコツですッ！" : "小さな動きで抜けられる", "精密で低速　もう一度で解除"],
      ["refresh", first ? "一息ついてくださいね♪" : "囲まれたら一息つこう", `リフレッシュで${clearArea}の弾を消去　使い切ると${REFRESH_RECHARGE_SECONDS}秒で補充`],
    ]),
    pull: lesson(line("pull", "まず一口 熱を確かめましょうッ！", "まず一口 熱を確かめよう"), [
      ["gauge", legacy ? "急に熱が変わると葉が傷む" : first ? "赤いふちで止めると香りが飛びますッ！" : "赤いふちで止めると香りが飛ぶ",
        "「吸う」で針を止める　暴走マスに注意"],
      ["thermo", first ? "熱の加減を確かめてね♪" : "熱の加減を確かめよう", "青で冷ます　オレンジで加熱　虹が最適"],
      ...(!legacy ? [["thermo", first ? "1口目が虹なら2口目は適温でもOKです♪" : "1口目が虹なら2口目は適温でもいい", "満点を狙うなら虹で提供"]] : []),
      ["life", first ? "吸いすぎや暴走でも葉が傷みます！" : "吸いすぎや暴走でも葉が傷む",
        legacy ? "葉HPが0％で失敗" : `葉HP半減で完成品質−${LEAF_DAMAGE.versusQualityLoss / 2}点　0％で失敗`],
      ["actions", first ? "いい香りがしたらお客さんへ♪" : "いい香りがしたら客に出そう", "2口から提供可能　虹の星が狙い目"],
    ]),
  };
  if (!cs.roomMatch) {
    const graze = {
      target: "graze", say: first ? "ギリギリまで引きつけてね♪" : "すれすれを抜けてみよう",
      label: `かすり＋${GRAZE_POINTS}点 × ${GRAZE_LIMIT}発まで（0点・満点を除く）`,
    };
    Object.assign(lessonHelp.steam.steps.at(-1), { skippable: true, startLabel: "とばす" });
    lessonHelp.steam.steps.push(graze);
    lessonHelp.steam.detail += `\n${graze.label}　${graze.say}`;
  }
  let pickedFlavor, outsideShelf;
  // 満量時の補正値は、台詞とは分けて選手の得意・苦手に添える。
  const mixLabel = avatar?.mixLabel;
  const maker = mixLabel?.getAttribute("aria-label");
  let bonus;
  function showBonus(full) {
    if (!avatar?.mixEdge || !mixLabel) return;
    const points = full ? avatar.mixEdge(cs.mix) : null;
    const value = points == null ? "" : (points > 0 ? "＋" : points < 0 ? "−" : "±") + Math.abs(points);
    if ((bonus?.textContent ?? "") === value) return;
    if (!bonus) bonus = document.createElement("span");
    bonus.textContent = value;
    if (value) mixLabel.append(bonus);
    else bonus.remove();
    mixLabel.setAttribute("aria-label", value ? maker + "　味の補正" + value + "点" : maker);
  }
  const lessonCoach = {
    name: avatar?.name ?? (first ? "ココタン" : "はじめ"),
    mixLabel,
    face: avatar?.face ?? imgFileUrl(`ui/face_icons/new/face_${first ? "pakki" : "hajime"}.webp`),
    hint(id, step) {
      if (id === "water" && hasOppositeFans(cs.drawWants)) return "「普通」ならみんなが吸いやすい";
      if (id === "mix" && step?.rule) {
        const { total, minimum, atLimit } = step.rule;
        showBonus(total >= minimum);
        if (!cs.mixInfo && !outsideShelf && !atLimit && total < minimum && ONE_PAN.includes(pickedFlavor)) {
          return line("special", "熱が合うとよく香る葉ですよ〜♪", "熱が合うとよく香る葉だ");
        }
        if (outsideShelf && atLimit) return line("remove", "どの葉を抜きましょう？", "どの葉を抜こうか");
        if (total < minimum && atLimit) return line("swap", "替えるなら一つ抜いてね♪", "替えるなら一つ抜こう");
        if (total > 0 && total < minimum) return voice?.add(minimum - total) ?? (first ? `あと${minimum - total}gですッ！` : `あと${minimum - total}g 何を足そうか`);
        if (total >= minimum) {
          if (pickedFlavor && !cs.mix[pickedFlavor]) return line("makeRoom", "まず1g減らしてね♪", "どれか1g減らそう");
          return line("full", "ぴったり12gですッ！", "12gぴったり この配合でいこう");
        }
      }
      if (id === "pack" && step?.selected) {
        const now = drawLabel(drawResistance({ ...cs, pack: step.selected.value, holes: null }));
        if (voice) return voice.packed(now);
        return first ? `水と詰め方で「${now}」ですッ！ 次の穴でも動きますよ〜♪` : `水と詰め方で「${now}」\n穴でもう一度動かせる`;
      }
      if (id === "holes" && step?.phase === "choose") {
        const [, done] = step.draw?.split("：") ?? [];
        if (done) return prediction(done);
      }
      if (id === "holes" && step?.phase === "punch") {
        if (step.next === "next") return line("nextRing", "一周できましたッ！ 次は内側です♪", "一周できた 次は内側だ");
        if (step.next === "done") return line("pierced", "全部あきました！ 出来はどうかな〜？", "よし 穴のそろい具合を見よう");
        if (step.holes?.length && !step.ring?.filled) return line("inner", "内側もそろえてね♪", "内側もそろえよう");
      }
      if (id === "timer" && step?.disabled?.start === false) {
        return line("timed", "葉に熱をなじませますよ〜♪", "じっくり熱をなじませよう");
      }
      if (id === "pull" && step) {
        if (step.canServe && step.canPull && step.leafWillFail) return "次の一口で葉HPが0に！\n今のうちに提供しよう";
        if (step.drawStatus) return (voice ?? DUEL_LINES.hajime).draw[step.drawCue] ?? step.drawStatus;
        if (step.canPull && step.hotCells?.length && (step.tone === "hot" || step.tone === "danger")) {
          return first ? "赤いふちは過熱ですッ！ 左の青で冷まして！" : "赤いふちは過熱だ　左の青で冷まそう";
        }
        if (step.canServe && step.tone === "optimal") return line("serve", "今が出しどきですッ♪", "よし 今が出しどきだ");
        if (step.canServe && !step.canPull) {
          if (step.tone === "cool" || step.tone === "cold") return first ? "少しぬるいまま お出しします" : "少しぬるいけど ここまでだ";
          return line("last", "吸い出しはここまでですッ！", "吸い出しはここまでだ 客に出そう");
        }
        if (step.rainbowStops?.length) {
          if (step.completed && step.tone === "optimal") return line("again", "このままもう一口ですッ！", "この熱でもう一口だ");
          return line("star", "次の一口で決めましょう♪", "次の一口で熱を合わせよう");
        }
        if (step.tone === "cool" || step.tone === "cold") return line("warm", "もう少し温めましょうッ！", "もう少し温めよう");
        if (step.tone === "hot" || step.tone === "danger") return line("cool", "少し冷ましましょうッ！", "少し冷まそう");
        if (step.canServe) return first ? "このままお出しできますッ！" : "このまま出せるな";
        if (step.tone === "platinum") return line("close", "あと少しですッ！", "あと少しだ");
      }
      return lessonHelp[id]?.brief;
    },
  };
  function onMixSelection(id, hidden) { pickedFlavor = id; outsideShelf = hidden; }
  return { lessonCoach, lessonHelp, onMixSelection };
}

export async function runVersusCraft({ rival, again = false, judges, flavorIds, stats, first, retry, final = false, equipment, stage, difficulty, duelOpponent, avatar, previousMix, local }) {
  // 専用ページの一時状態。連戦しても前の一台の疲労を持ち越さない。
  Object.assign(state.stats, stats);
  state.stamina = maxStamina();
  config.statEffectColors = false;
  // stepSetup が装備を検査する。VSの一時データに限り選んだ一式を貸し出す。
  state.owned = [...new Set([...state.owned, equipment.bowl, equipment.hms])];
  // 合言葉対戦は両端を配信中の対戦APIと同じルールに保つ。CPU・挑戦状には部屋がない。
  const roomEnded = duelOpponent?.roomEnded;
  const roomMatch = !!roomEnded;
  const cs = newSession(first ? "tutorial" : "practice");
  Object.assign(cs.equip, equipment);
  // 連戦中だけ前の自分の葉を候補にする。穴あけは毎回自分で行う。
  if (previousMix) cs.preparation = { previous: { mix: previousMix } };
  Object.assign(cs, {
    practiceKind: "versus", roomMatch, sameBuild: roomMatch && duelOpponent.sameBuild === true,
    steamRival: !first && !duelOpponent ? rival.id : null,
    // 配合履歴を作ると本編のレベル制が有効になる。ストーリーの固定能力は一台にだけ渡す。
    audienceIds: [], stage,
    ...(!duelOpponent && { versusStats: stats, storyPace: storyDifficulty(difficulty, first) }),
    previewDuel: !final, previewCup: final,
    orderFlavorIds: [...flavorIds], mixLimit: MIX_LIMIT,
    setupGenreTabs: tabs => markGenreTabs(rival.judges, tabs),
    mixTasteFans: taste => rival.judges.filter(guest => preference(guest, taste) > 0).length,
    rankModel: versusRank(craft => computeShisha(craft).craftQuality, roomMatch, !duelOpponent),
    judges: rival.judges,
    drawWants: DRAW_LEVELS.map(feel => rival.judges.filter(guest => guest.feel === feel).map(({ id }) => id)),
  });
  if (!duelOpponent) cs.glintNewFlavor = glintNewFlavor;
  Object.assign(cs, coachFor(cs, { first, retry, judges, avatar }));
  // 再戦の短い自動案内と、いつでも読める初回の説明を分ける。配合中の選択・助言は差し替えない。
  cs.reviewLesson = () => coachFor(cs, { first: !avatar, judges, avatar, review: true });
  cs.onReview = judges.onPause;
  // 一人用も対戦と同じ作り手の絵を使う。はじめだけは手と道具を別々に動かす。
  const maker = avatar ?? { id: "hajime", intro: castArt("hajime", ".vd-fighter"), face: faceIconUrl("hajime") };
  cs.duelTools = maker.tools;
  cs.introPortrait = maker.intro;
  cs.makerPoses = makerPoses(maker);
  cs.mindPortraits = () => mindPortraits(maker.id, maker.face, cs.makerPoses);
  if (maker.id !== "hajime") {
    cs.craftPortrait = maker.intro;
    cs.craftPortrait.dataset.character = maker.id;
  }
  // 縦の作業台（looks/vertical/craft.js）が、上段とパートの見出しとして差し込む。
  const opponent = cs.opponent = duelOpponent ?? createOpponent(rival, again, judges.button);
  const partCall = cs.partCall = createPartCall();
  try {
    // 部屋が閉じたら次の工程へ進めない。一時的な通信エラーは対象外。
    const checkCurrent = () => {
      if (roomEnded?.aborted) throw new DOMException("Room closed", "AbortError");
    };
    const served = await makeToServing(cs, { signal: roomEnded, checkCurrent, waitForOpponent: duelOpponent?.waitForOpponent,
      onStep: (step, craft) => opponent.react(step, craft) });
    if (!served) throw new Error("Versus craft interrupted");
    const shisha = cs.failed ? null : computeShisha(cs);
    // 作品の品質と吸い出しの集中は素点のまま。対戦に送る工程点と5項目の平均をそろえる。
    const steam = roomMatch ? cs.steam?.score : grazeScore(cs.steam?.score, cs.steam?.grazes);
    const score = rivalCraftScore(cs, shisha, [{ score: steam }, cs.pull]);
    const resistance = onDrawScale(drawResistance(cs));
    const draw = shisha ? { feel: drawLabel(resistance), resistance } : { feel: null };
    // フリー対戦の審査へ渡すのは完成した一台だけ。
    if (local) Object.assign(local, { failure: cs.failed, forecast: cs.foilForecast });
    const steps = { water: cs.waterResult?.score ?? null, pack: null, holes: cs.holes?.score ?? null,
      heat: cs.heat?.score ?? null, steam: steam ?? null, pull: cs.pull?.score ?? null };
    if (duelOpponent) return {
      mix: Object.fromEntries(Object.entries(cs.mix).filter(([, grams]) => grams > 0)),
      score, equipment, failed: !!cs.failed, ...draw,
      steps,
    };
    return {
      mix: cs.mix, failed: cs.failed, forecast: cs.foilForecast,
      steps: { ...steps, holes: cs.holes?.skipped ? null : steps.holes, quality: shisha?.craftQuality },
      score, ...draw,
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
