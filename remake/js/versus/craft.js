// 本編の作業台を一台だけ借りる。審査・報酬と保存は水煙VS側で行う。
import { config, state } from "../core/state.js";
import { maxStamina } from "../core/stats.js";
import { retireScreen } from "../core/ui.js";
import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { mountCraftMusic } from "../core/audio.js";
import { createRankMusic } from "../craft/rank-music.js";
import { FINAL, RIVALS, shortFlavor, versusGrade } from "./rules.js";
import { newSession } from "../craft/session.js";
import { makeToServing } from "../craft/practice.js";
import { computeShisha, rivalCraftScore } from "../craft/score.js";
import { evaluationOf } from "../craft/feedback.js";
import { heatPreference } from "../craft/temperature-model.js";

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

const ASIDES = {
  naru: {
    mix: name => `${name}か。……ちょっとメモ取っていいか？`,
    favorite: "ミントか。あいつ、もうこっち見てるぞ",
    just: "全部、俺と同時かよ。やるな",
    early: "その炭、俺ならもうちょい待つぜ",
    late: "灰が白いな。ひと振りしとけよ",
  },
  ageha: {
    mix: name => `${name}だ！　うち、一口目予約っ♪`,
    favorite: "バニラだ！　アイス残しとけばよかった！",
    just: "ピカッ、パッ！　ハジメっち、今のもっかい！",
    early: "えっ、もう取るの？　うちまだだよ！",
    late: "ハジメっち、炭ちっちゃくなってない？",
  },
  adam: {
    mix: name => `${name}か。俺のりんごと勝負だ`,
    favorite: "パイナップルか。半分は正解だ",
    just: "……見事だ。炭に文句はない",
    early: "まだ黒いな。炭にも食べ頃がある",
    late: "待ちすぎだ。りんごと違って、熟さんぞ",
  },
  minto: {
    mix: name => `${name}を指名？　見る目あるね♡`,
    favorite: "ダブルアップル？　ふたりも指名したの？♡",
    just: "炭のこと、ずっと見てたね。次はみんとね♡",
    early: "もう待てなかったの？　せっかちさん♡",
    late: "みんとなら、そんなに待たせないよ？♡",
  },
  dr_charcoal: {
    mix: name => `${name}か。熱の入り方、測っていい？`,
    favorite: "四人の味が揃ったね。……全員、前のめりだ",
    just: "今の手つき、うちの機械に教えてくれない？",
    early: "そこで取るのか。芯の温度を知りたいな",
    late: "縮んだぶん、何グラムだろう。量っていい？",
  },
};

function rivalAside(id, step, { mix, heat }) {
  const rival = id === FINAL.id ? FINAL : RIVALS.find(r => r.id === id);
  const lines = ASIDES[id];
  if (!rival || !lines) return null;
  const face = faceIconUrl(id, null, { style: "new" });
  if (!face) return null;
  if (step === "mix") {
    const [main] = Object.keys(mix || {}).filter(key => mix[key] > 0).sort((a, b) => mix[b] - mix[a]);
    if (!main) return null;
    // 常連や博士戦の四人の好みは、投票と同じ2gから。
    const favorite = rival.judges.filter(guest => guest.flavor).every(guest => mix[guest.flavor] >= 2);
    const text = favorite ? lines.favorite : lines.mix(shortFlavor(main));
    return { step: "pack", name: rival.name, face, text };
  }
  if (step !== "heat" || !heat?.picks?.length) return null;
  const early = heat.picks.some(pick => ["raw", "early", "pre"].includes(pick));
  const text = heat.picks.every(pick => pick === "just") ? lines.just : early ? lines.early : lines.late;
  return { step: "timer", name: rival.name, face, text };
}

function coachFor(first, retry, final) {
  const mixTip = first ? "好きな味を合わせて、ちょうど12gですッ！"
    : final ? "あの4人なら、どんな一台を待ってるかな" : "常連さん、どんな味が吸いたいって言ってたっけ";
  function lesson(brief, instructions) {
    const lines = retry ? [[instructions[0][0], brief]] : instructions;
    const steps = lines.map(([target, say], i) => i === lines.length - 1 ? { target, say }
      : { target, say, skippable: true, startLabel: "とばす" });
    return { brief, steps, detail: steps.map(s => s.say).join("。") };
  }
  const lessonHelp = {
    water: lesson(first ? "「注ぐ」を長押しして、目盛りで離しましょうッ！" : "長押しで注いで、吸い心地を決めよう", [
      ["hold", first ? "「注ぐ」を長押しですッ！ 離すと止まります" : "長押しで注ぐ。多ければ少しこぼそう"],
      ["band", first ? "右の目盛りの「普通」を狙ってみましょう♪" : "水が多いほど吸い心地は重くなる"],
    ]),
    mix: lesson(mixTip, [
      ["shelf", first ? "葉を押すと1g！ 入れた量は葉の右上に出ますッ！" : "葉を押すと1g。入れた量は右上の数字だ"],
      ["selected", first ? "＋と−で、合計12gにしてくださいね〜♪" : "＋と−で合計12gにしよう"],
      ["ok", first ? "はかりが12gになったら「決定」ですッ！" : mixTip],
    ]),
    pack: lesson(first ? "詰め方に迷ったら、ノーマルですッ！" : "詰め方で吸い心地が変わるぞ", [
      ["bowl", first ? "葉を入れる器のことを、ハガルって言うんですッ！" : "ハガルに葉を詰めよう"],
      ["cards", first ? "ふんわり詰めると軽く、密にすると重くなりますよ〜♪" : "ふんわり詰めると軽く、密にすると重くなる"],
    ]),
    holes: lesson(first ? "針と目印が重なったら押して、金色で離しますッ！" : "目印で押して金色で離そう", [
      [["cards", "foil"], first ? "まずは穴の配置を選びますッ！ 穴が多いほど軽く吸えます" : "まずは配置を選ぼう。穴が多いほど軽く吸える"],
      ["foil", first ? "配置を決めるとひし形が光りますッ！ 針が重なったら押してね♪" : "配置を決めたら、針と光るひし形が重なる瞬間に押そう"],
      ["poke", first ? "金色で離しましょうッ！ 押す長さをそろえるのがコツです" : "金色で離す。押す長さをそろえよう"],
    ]),
    heat: lesson(first ? "白く光ったらタッチですッ！" : "白く光った炭をタッチしよう", [
      ["coal", first ? "炭が白く光った瞬間に、タッチですッ！" : "白く光った瞬間にタッチしよう"],
      ["coals", first ? "早すぎても遅すぎてもダメ。三つとも焼きますよ〜♪" : "三つとも、光った順に取ろう"],
    ]),
    timer: lesson(first ? "3分以上でスタートですッ！ 迷ったら5分ですよ〜♪" : "温度計を見て蒸らし時間を決めよう", [
      ["presets", first ? "下のボタンで蒸らし時間を選べます。迷ったら5分ですッ！" : "下のボタンで蒸らし時間を選ぼう"],
      ["thermo", first ? "長く蒸らすほど熱が入ります。温度計をよく見てくださいね〜♪" : "長く蒸らすほど熱が入る。温度計が目安だ"],
    ]),
    steam: lesson(first ? "ハートの白い丸を守ってくださいッ！" : "ハートの白い丸を守ろう", [
      ["core", first ? "ハートの白い丸に、雑念を当てないでくださいね〜♪" : "白い丸に雑念が当たると減点だ"],
      ["pad", first ? "スティックを指で動かして、よけるんですッ！" : "スティックを動かしてよけよう"],
    ]),
    pull: lesson(first ? "「吸う」で針を止めて、虹を狙いますッ！" : "「吸う」で針を止めて、虹を狙おう", [
      ["gauge", first ? "最後は吸い出しですッ！ 「吸う」で針を止めます" : "「吸う」で針を止めよう"],
      ["thermo", first ? "左で止めると冷めて、右で温まりますよ〜♪" : "左で冷めて、右で温まる。虹が目標だ"],
      ["ctrl", first ? "2口吸ったら、虹に合わせて「提供する」ですッ！" : "2口以上吸って、虹に合わせたら提供しよう"],
    ]),
  };
  const lessonCoach = {
    name: first ? "ココタン" : "はじめ",
    face: imgFileUrl(`ui/face_icons/new/face_${first ? "pakki" : "hajime"}.webp`),
    hint(id, step) {
      if (id === "mix" && step?.rule?.total > 0) {
        const left = step.rule.minimum - step.rule.total;
        if (left > 0) return first ? `あと${left}gで決定できますッ！` : null;
        if (first) return "ぴったりですッ！ 入れ替えは−から♪";
        // 2段の棚でもはかりを隠さないよう、本編と同じ温度の目安を短く伝える。
        if (step.bands?.delicateShare > 0) return "低めで出すと香りが伸びるぞ";
        const pref = heatPreference(step.bands?.t);
        if (pref === "高温") return "緑の帯は高め。先に熱を入れよう";
        if (pref === "低温") return "緑の帯は低め。温めすぎに注意だ";
        return "緑の帯は中ほど。一口ずつ合わせよう";
      }
      if (id === "holes" && step?.phase === "choose") return first ? "迷ったら真ん中の「普通」を選びましょうッ！" : "穴が多いほど軽く、少ないほど重くなるぞ";
      // 時計はゲーム内の時間。実際に雑念をよける秒数は本編タイマーの案内を使う。
      if (id === "timer" && step?.main && !step.disabled.start) {
        return step.main + (first ? "「スタート」で開始ですッ！" : "温度の目安も見ておこう");
      }
      if (id === "pull" && step) {
        // 右端の赤枠は暴走マス。温める側の色と取り違えないようにする。
        if (!step.drawStatus && step.completed < step.limit && !step.rainbowStops?.length && ["cool", "cold"].includes(step.tone)) {
          return first ? "右のオレンジで「吸う」ですッ！" : "右のオレンジで吸って温めよう";
        }
        if (!first) return null; // 2戦目からは温度・残り回数に応じた本編の案内。
        if (step.canServe && (["optimal", "platinum"].includes(step.tone) || !step.canPull)) return "今ですッ！ 「提供する」を押しましょう";
        if (step.rainbowStops?.length) return "虹の目盛りで「吸う」ですよ〜♪";
        if (["hot", "danger"].includes(step.tone)) return "左の青で冷ましましょうッ！";
      }
      return lessonHelp[id]?.brief;
    },
  };
  return { lessonCoach, lessonHelp };
}

export async function runVersusCraft({ rivalId, flavorIds, stats, first, retry, final = false, equipment, assistLevel = 0 }) {
  // 専用ページの一時状態。連戦しても前の一台の疲労を持ち越さない。
  Object.assign(state.stats, stats);
  state.stamina = maxStamina();
  config.statEffectColors = false;
  // stepSetup が装備を検査する。VSの一時データに限り選んだ一式を貸し出す。
  state.owned = [...new Set([...state.owned, equipment.bowl, equipment.hms])];
  const cs = newSession(first ? "tutorial" : "practice");
  Object.assign(cs.equip, equipment);
  Object.assign(cs, {
    practiceKind: "versus", audienceIds: [],
    retryAssist: assistLevel > 0, retryAssistLevel: assistLevel,
    previewDuel: !final, previewCup: final,
    orderFlavorIds: [...flavorIds],
    ...coachFor(first, retry, final),
  });
  const music = createRankMusic({ openingUrl: `../assets/audio/craft/themes/${rivalId}.mp3` });
  const releaseMusic = mountCraftMusic(music);
  // 穴、炭、蒸らしのうち終了した工程だけで次の曲を決める。完成品質と吸い出しは結果に加える。
  const updateMusic = () => music.setGrade(versusGrade(rivalCraftScore(cs, null, [cs.steam])));
  try {
    // 一台につき一度だけ抽選。配合と炭焼きに各2割、残りはいつもの案内だけ。
    const roll = Math.random();
    const asideStep = roll < .2 ? "mix" : roll < .4 ? "heat" : null;
    const onStep = step => {
      if (step === asideStep) cs.rivalAside = rivalAside(rivalId, step, cs);
    };
    if (!await makeToServing(cs, { onScored: updateMusic, onStep })) throw new Error("Versus craft interrupted");
    return {
      mix: cs.mix, failed: cs.failed, tip: retryTip(cs),
      score: rivalCraftScore(cs, cs.failed ? null : computeShisha(cs), [cs.steam, cs.pull]),
    };
  } finally {
    releaseMusic();
    retireScreen();
  }
}
