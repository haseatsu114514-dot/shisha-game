// 本編の作業台を一台だけ借りる。審査・報酬と保存は水煙VS側で行う。
import { config, state } from "../core/state.js";
import { maxStamina } from "../core/stats.js";
import { retireScreen } from "../core/ui.js";
import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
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
    if (label === "普通" && hasOppositeFans(cs.drawWants)) return "予想は「普通」\n全員に加点！";
    if (voice) return voice.predict(label, n);
    if (first) return `予想は「${label}」ですッ！\n` + (n ? `好みが合うのは${n}人です♪` : "好みが合う人はいませんね〜");
    return `予想は「${label}」\n` + (n ? `好みが合うのは${n}人だ` : "好みが合う人はいないな");
  };
  const mixTip = line("mix", "枠のハートはみんなの好み！\n斜め2つの方が強いですッ♪", "枠内は全体の好みだ\n斜め2つの方が強いぞ");
  const clearArea = Number.isFinite(refreshEffect(cs).radius) ? "ハートの周り" : "画面全体";
  function lesson(brief, instructions, compact = !review && (retry || !!voice)) {
    const lines = compact ? [[instructions[0][0], brief]] : instructions;
    const steps = lines.map(([target, say], i) => i === lines.length - 1 ? { target, say }
      : { target, say, skippable: true, startLabel: "とばす" });
    return { brief, steps, detail: steps.map(s => s.say).join(voice ? " " : "\n") };
  }
  const lessonHelp = {
    water: lesson(line("water", "点線の間で指を離すッ！ 多ければ「こぼす」！", "点線の間まで「注ぐ」 多ければ「こぼす」だ"), [
      ["band", first ? "黄色い点線の間が適量です♪ 多いほど 重い吸い感ですッ！" : "水が多いほど吸い感は重くなる"],
      ["suction", first ? "三角は審査員の好みですッ♪ ピッタリじゃなくても大丈夫！" : "三角は審査員の好みだ 少しずれても大丈夫だぞ"],
      ["suction", first ? "三角の近くなら高得点！ お隣の段でも加点ですよ〜♪" : "三角の近くなら高得点だ 隣の段でも加点されるぞ"],
      [() => judges.button, first ? "審査員の好みを見たい時は ここですッ！" : "審査員の好みは ここでいつでも見られる"],
      ["hold", first ? "「注ぐ」も「こぼす」も長押しですッ！ 離すと止まります" : "長押しで注ぐ 多ければ少しこぼそう"],
    ]),
    mix: lesson(mixTip, voice ? [
      ["shelf", voice.shelf],
      ["genres", voice.genres],
      ...(avatar.mixEdge ? [["summary", "得意と苦手の差が6gを超えると味に補正"]] : []),
      ["summary", voice.summary(MIX_LIMIT)],
    ] : [
      ["shelf", first ? "葉を押すと1g！ 箱の印が 味の種類ですよ〜♪" : "葉を押すと1g 箱の印が味の種類だ"],
      ["genres", first ? "斜めのハート2つが好評ですッ！\nタブで味を絞れますよ〜♪" : "斜めのハート2つが好評だ\nタブで味を絞り込もう"],
      ["selected", first ? `最大${MIX_LIMIT}種類！ ＋と−で合計12gですッ！` : `${MIX_LIMIT}種類まで ＋と−で合計12gにしよう`],
    ], !voice && retry),
    pack: lesson(line("pack", "水と詰め方と穴 三つの合わせ技ですッ！", "吸い感は 水・詰め方・穴の合わせ技だ"), [
      ["bowl", first ? "葉を入れる器のことを ハガルって言うんですッ！" : "ハガルに葉を詰めよう"],
      ["cards", cs.roomMatch ? "ふんわり詰めると軽く 密にすると重くなる"
        : first ? "吸い感の決め手は水！ ふんわりで少し軽く 密にすると少し重くなります♪" : "吸い感の決め手は水だ ふんわりで少し軽く 密にすると少し重くなる"],
      ["draw", first ? "金の輪が吸い感の予想ですッ！ 三角の印が狙い目ですよ〜♪" : "金の輪が予想 三角の印に近づけよう"],
    ]),
    holes: lesson(line("holes", "輪と◆が重なったら「刺す」！\n「今離す」でパッと離してね♪", "輪と◆が重なったら「刺す」\n「今離す」でサッと離そう"), [
      [["cards", "foil"], first ? "穴が多いほど軽く 少ないほど重くなりますよ〜♪" : "まずは配置を選ぼう 穴が多いほど軽く吸える"],
      ["aim", first ? "針先の輪が◆に重なったら 下の「刺す」を長押ししてね♪" : "針先の輪が◆に重なったら 下の「刺す」を長押ししよう"],
      ["hold", first ? "線が伸びて穴が広がりますよ♪\n毎回、押す長さをそろえてね♪" : "線が伸びて穴が広がるぞ\n毎回、押す長さをそろえよう"],
      ["release", first ? "「今離す」が出たらすぐ離して\n二重丸なら穴は標準の大きさ♪" : "「今離す」が出たらすぐ離そう\n二重丸なら穴は標準の大きさだ"],
      ["over", first ? "「押しすぎ」は穴が大きい合図\n線が一周したら「長すぎる」！" : "「押しすぎ」は穴が大きい合図\n線が一周すると「長すぎる」だ"],
    ], false),
    heat: lesson(line("heat", "白く光ったらタッチですッ！", "白く光った炭をタッチしよう"), [
      ["coal", first ? "炭が白く光った瞬間に タッチですッ！" : "白く光った瞬間にタッチしよう"],
      ["coals", first ? "早すぎても遅すぎてもダメ 三つとも焼きますよ〜♪" : "三つとも 光った順に取ろう"],
    ]),
    timer: lesson(line("timer", "3分以上でスタートですッ！ 迷ったら5分ですよ〜♪", "温度計を見て蒸らし時間を決めよう"), [
      ["presets", first ? "3分以上でスタートできます 迷ったら5分ですッ！" : "3分・5分・8分から蒸らし時間を選ぼう"],
      ["thermo", first ? "長く蒸らすほど熱が入ります 温度計をよく見てくださいね〜♪" : "長く蒸らすほど熱が入る 温度計が目安だ"],
    ]),
    steam: lesson(line("steam", "ハートの白い丸を守ってくださいッ！", "ハートの白い丸を守ろう"), [
      ["core", first ? "ハートの白い丸に弾が当たると減点ですッ！" : "ハートの白い丸に弾が当たると減点だ"],
      ["pad", first ? "盤面かスティックをドラッグしてよけましょう♪" : "盤面かスティックをドラッグしてよけよう"],
      ["precision", first ? "「精密」でゆっくり移動！ もう一度押すと元通りです" : "「精密」でゆっくり移動 もう一度押すと元に戻る"],
      ["refresh", `「リフレッシュ」で${clearArea}の弾を消す 使い切ると${REFRESH_RECHARGE_SECONDS}秒で補充`],
    ]),
    pull: lesson(line("pull", "「吸う」で針を止めて 虹を狙いますッ！", "「吸う」で針を止めて 虹を狙おう"), [
      ["gauge", first ? "「吸う」で針を止めますッ！ 左で冷めて 右で温まります♪" : "左で冷めて 右で温まる 「吸う」で針を止めよう"],
      ["thermo", first ? "白い矢印が今の温度 虹の帯が最適温ですッ！" : "白い矢印を虹の帯に合わせよう"],
      ["actions", first ? "2口から提供できます♪ 最適温で「提供する」ですッ！" : "2口から提供できる 虹に届いたら「提供する」だ"],
    ]),
  };
  // 短い再戦案内でも、何が次の工程まで残るかを一緒に見せる。
  lessonHelp.steam.steps[0].label = cs.roomMatch ? "被弾1回で吸い出しに暴走マス1個" : RUNAWAY_HIT_GUIDE;
  lessonHelp.pull.steps[0].label = "暴走マスで止めると温度が乱れ 葉が傷む";
  if (!cs.roomMatch) {
    lessonHelp.holes.steps.at(-1).label = "大穴は減点 連続成功もストップ";
    const graze = {
      target: "graze", say: "白丸すれすれでよけると「かすり」！ ランクも早く伸びるよ",
      label: `蒸らし＋${GRAZE_POINTS}点 × ${GRAZE_LIMIT}発まで（0点・満点は除く）`,
    };
    Object.assign(lessonHelp.steam.steps.at(-1), { skippable: true, startLabel: "とばす" });
    lessonHelp.steam.steps.push(graze);
    lessonHelp.steam.detail += `\n${graze.say}　${graze.label}`;
  }
  let pickedFlavor, outsideShelf;
  const lessonCoach = {
    name: avatar?.name ?? (first ? "ココタン" : "はじめ"),
    mixLabel: avatar?.mixLabel,
    face: avatar?.face ?? imgFileUrl(`ui/face_icons/new/face_${first ? "pakki" : "hajime"}.webp`),
    // 配合中だけ、選んだ葉の特徴を案内する。満量・種類の上限では入れ替えの操作を優先。
    get text() {
      if (cs.mixInfo || outsideShelf || !ONE_PAN.includes(pickedFlavor)) return;
      const amounts = Object.values(cs.mix).filter(Boolean);
      if (amounts.length < MIX_LIMIT && amounts.reduce((sum, g) => sum + g, 0) < 12) {
        return voice?.special ?? "OPは虹で提供すると高得点！\n虹は広く 金と緑は狭い";
      }
    },
    hint(id, step) {
      // 両端に分かれたら共通の水入れの助言を優先する。初戦や選手固有の操作説明は残す。
      if (id === "water") {
        if (voice && hasOppositeFans(cs.drawWants)) return "「普通」なら全員に加点\n一人に合わせるなら三角へ";
        if (!first && !voice) return null;
      }
      if (voice && id === "mix" && step?.rule?.total > 0) {
        const { total, minimum, atLimit } = step.rule;
        if (outsideShelf && atLimit) return voice.remove;
        if (total < minimum && atLimit) return voice.swap;
        if (total < minimum) return voice.add(minimum - total);
        if (pickedFlavor && !cs.mix[pickedFlavor]) return voice.makeRoom;
        if (!avatar.mixEdge) return voice.full;
        const edge = avatar.mixEdge(cs.mix);
        return edge ? `味の補正${edge > 0 ? "＋" : "−"}${Math.abs(edge)}点` : "味の補正±0点";
      }
      if (id === "mix" && step?.rule?.total > 0) {
        const left = step.rule.minimum - step.rule.total;
        if (outsideShelf && step.rule.atLimit) {
          return first ? "内訳で外す葉を選んで\n「−」で0gにしましょうッ！" : "内訳で外す葉を選んで\n「−」で0gにしよう";
        }
        if (left > 0 && step.rule.atLimit) return first ? `${MIX_LIMIT}種類ですッ！ 入れ替えは−で0gに♪` : `${MIX_LIMIT}種類まで 入れ替えは−で0gにしよう`;
        if (left > 0) return first ? `あと${left}gで決定できますッ！` : `あと${left}g 葉を足そう`;
        if (pickedFlavor && !cs.mix[pickedFlavor]) {
          return first ? "入れ替えは内訳から！\n減らす葉を選んで「−」ですッ" : "内訳で減らす葉を選んで\n「−」で1g空けよう";
        }
        return first ? "ぴったり12g！ 「決定」ですッ！" : "12gぴったり この配合でいこう";
      }
      if (id === "pack" && step?.selected) {
        const now = drawLabel(drawResistance({ ...cs, pack: step.selected.value, holes: null }));
        if (voice) return voice.packed(now);
        return first ? `水と詰め方で「${now}」ですッ！ 次の穴でも動きますよ〜♪` : `水と詰め方で「${now}」 穴でもう一度動かせるぞ`;
      }
      if (id === "holes" && step?.phase === "choose") {
        const [, done] = step.draw?.split("：") ?? [];
        if (done) return prediction(done);
      }
      if (id === "holes" && step?.phase === "punch") {
        if (step.next === "next") return line("nextRing", "一周できましたッ！ 次は内側です♪", "一周できた 次は内側だ");
        if (step.next === "done") return line("pierced", "全部あきました！ 出来はどうかな〜？", "よし 穴のそろい具合を見よう");
        if (step.holes?.length && !step.ring?.filled) return line("inner", "次のひし形は内側ですよ〜♪", "内側のひし形に針を合わせよう");
      }
      // 時計はゲーム内の時間。実際に雑念をよける秒数は本編タイマーの案内を使う。
      if (id === "timer" && step?.main && !step.disabled.start) {
        if (voice) return voice.timed(step.dodgeSeconds);
        return step.main + (first ? "「スタート」ですッ！" : "温度の目安も見ておこう");
      }
      if (id === "pull" && step) {
        // 吸っている間は実際の手応え（暴走・会心を含む）を優先する。
        if (step.drawStatus) return voice?.draw[step.drawCue] ?? step.drawStatus;
        if (step.canServe && step.tone === "optimal") {
          return line("serve", "虹に届きましたッ！ 「提供する」を押しましょう♪", "虹に届いた！「提供する」で仕上げよう");
        }
        if (step.canServe && !step.canPull) {
          const last = line("last", "吸い出しはここまでですッ！ 「提供する」を押しましょう", "吸い出しはここまでだ 「提供する」で仕上げよう");
          return step.tone === "cool" || step.tone === "cold" ? last.replace("「提供する」", "「ぬるいまま提供」") : last;
        }
        if (step.canServe) {
          const ready = first && !voice ? "このまま提供できますッ！" : "このまま提供できる";
          if (step.rainbowStops?.length) return ready + "\n最適温を狙うなら虹の星で吸おう";
          if (step.tone === "cool" || step.tone === "cold") return ready + "\n温めるなら右のオレンジで吸おう";
          if (step.tone === "hot" || step.tone === "danger") return ready + "\n冷ますなら左の青で吸おう";
          return ready;
        }
        if (step.rainbowStops?.length) {
          if (step.completed && step.tone === "optimal") return line("again", "そのまま虹の星でもう一口ですッ！", "虹をキープ 星でもう一口だ");
          return line("star", "虹の星に針が来たら「吸う」ですッ！", "虹の星に針が来たら「吸う」を押そう");
        }
        // 右端の赤枠は暴走マス。温める側の色と取り違えないようにする。
        if (step.tone === "cool" || step.tone === "cold") return line("warm", "右のオレンジで「吸う」ですッ！", "右のオレンジで吸って温めよう");
        if (step.tone === "hot" || step.tone === "danger") return line("cool", "左の青で冷ましましょうッ！", "左の青で吸って 虹に近づけよう");
        if (voice) return step.tone === "platinum" ? voice.close : voice.pull;
        if (!first) return null;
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
    practiceKind: "versus", roomMatch, steamRival: !first && !duelOpponent ? rival.id : null,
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
