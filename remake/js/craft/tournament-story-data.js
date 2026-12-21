// 台本の選択だけを行う。工程の評価・在庫・票は変更しない。
import { careRounds } from "./tournament-format.js";
import { DB } from "../core/data.js";
import { temperatureBands } from "./temperature-model.js";
import { temperatureStateAtFinish } from "./temperature-records.js";
import { withoutMakerPrefix } from "./served-eval.js";

export const TOURNAMENT_STORY_STEPS = new Map([[0, "opening"], [3, "packed"], [7, "waiting"]]);
// 大会の合間の掛け合い（#3060）: 開始前・審査員への提供開始・結果発表前。台本は章ごとの `${event}_${chapter}`。
// 第2章の開始前は既存の stations が受け持つ。第2章の提供開始は interlude_pull（心の声）の直後に声の掛け合い、
// 第3・4章の開始前は当日の場面の後、作り始める直前に読む（オーナー 2026-11-10 04:48「全部推奨で」）。
export const TOURNAMENT_BANTER_EVENTS = Object.freeze(["prestart", "serve", "preresult"]);
const PACKING = { fluffy: "ふんわり詰め", normal: "均等な詰め方", firm: "デンスパック" };
// 共通工程のうち、上園が話す行だけ第3章の審査員エミルへ切り替える。
function leafName(id) {
  return withoutMakerPrefix(DB.flavorById[id]?.short_name || DB.flavorById[id]?.name || id);
}
const tooHot = (result, bands) => result.over ?? (result.temp > bands.ideal[1]);
const NATIONAL_JUDGE_SCENES = new Set(["mix_single", "mix_blend", "crowd_2", "aroma_good", "aroma_work", "aroma_unknown"]);
// 第4章（世界大会）の審査員は千翠・エミル・太陽。博士の行は太陽へ、上園の行は第3章と同じエミルの行へ切り替える。
const WORLD_JUDGE_SCENES = new Set(["packed_intro", "pack_fluffy", "pack_normal", "pack_firm"]);
function sceneIdFor(chapter, id) {
  if (chapter === 4 && WORLD_JUDGE_SCENES.has(id)) return `${id}_4`;
  return chapter >= 3 && NATIONAL_JUDGE_SCENES.has(id) ? `${id}_3` : id;
}

/**
 * 第2章・提供後の票（2回目の投票）を見たあとのあげはの区分（#1649）。
 * 実際に投入された票（progress.lastVotes / votes）だけから決め、記録が無ければ票に触れない "unknown"。
 */
export function agehaServedVotes(progress) {
  const last = progress?.lastVotes;
  if (!last || progress.voted !== 2) return "unknown";
  const rows = Object.values(last);
  if (rows.some(row => row?.first === "ageha")) return "first";
  if (rows.some(row => (row?.points?.ageha || 0) > 0)) return "second";
  const total = Object.values(progress.votes || {}).reduce((sum, row) => sum + (row?.ageha || 0), 0);
  return total > 0 ? "none" : "zero";
}
/** 第2章・提供の実績（吸い出しの温度と提供時の香り）から、はじめの独白の区分を返す。 */
export function hajimeServedState(cs) {
  const pull = cs?.pull, aroma = cs?.tournamentStory?.servedAroma;
  if (!Number.isFinite(pull?.temp)) return "work";
  const bands = temperatureBands(cs);
  if (temperatureStateAtFinish(pull, bands) !== true) return tooHot(pull, bands) ? "hot" : "cold";
  return Number.isFinite(aroma) && aroma >= 65 ? "good" : "work";
}

// 第2章の工程の区切り（提供・調整1・調整2）に、合間の掛け合いの前に置くパッキーと審査員の実況（#2213 DR-08）。
// 第1章の r2_end／r3_end／remake_round4_end に当たる。結果や点数は言わない。
const CH2_ROUND_ENDS = { interlude1: "served", interlude2: "care1", interlude3: "care2" };
function craftScene(cs, id) {
  const key = `tournament_craft_${id}`;
  const guest = cs?.chapter === 2 && cs.audienceIds?.includes("samechan");
  return (guest && DB.dialogues[`${key}_guest`]) || DB.dialogues[key];
}
// 第4章の提供後・調整1回目の後の審査員の一言（#3097 第2弾・2026-11-21 オーナー「大会中の途中の会話とかも厚くしたい」）。
// その後に客席の応援の声（大会の朝に一言をくれた人。chapters/ch4-morning.js の順＝恋人が先）を続ける。
// 調整1回目の後は一人目、提供後は二人目（来てくれた人が二人以上の時だけ）。
const CH4_ROUND_ENDS = { interlude1: "served", interlude2: "care1" };
const ROUND_ENDS = { 2: CH2_ROUND_ENDS, 4: CH4_ROUND_ENDS };
/** 第4章の客席の声の台本がある人（tournament_craft_stands_4_<id>）。大会の朝の一言（ch4_morning_cheer_<id>）と同じ顔ぶれ。 */
export const CH4_STANDS_IDS = Object.freeze(["tsumugi", "minto", "rio", "ageha", "mashiro", "samechan", "hiyori", "noor",
  "adam", "kumicho", "kuraudo", "ayatori", "steve", "volk"]);
const CH4_STANDS_AT = { interlude1: 1, interlude2: 0 };
/**
 * 合間の掛け合いの前に読む区切りの実況。無ければ null。
 * @param options.supporters 第4章で客席から声をかける人（大会の朝に一言をくれた順。いなければ空）
 */
export function tournamentStoryLeadIn(cs, event, { supporters = [] } = {}) {
  const chapter = cs?.chapter;
  const part = ROUND_ENDS[chapter]?.[event] || null;
  const scene = part && craftScene(cs, `roundend_${chapter}_${part}`);
  if (part && !scene) throw new Error(`大会演出の台本がありません: roundend_${chapter}_${part}`);
  if (!scene) return null;
  const supporter = chapter === 4 ? supporters?.[CH4_STANDS_AT[event]] : null;
  const stands = CH4_STANDS_IDS.includes(supporter) ? DB.dialogues[`tournament_craft_stands_4_${supporter}`] : null;
  return { dialogue_id: `tournament_craft_${chapter}_${event}_roundend`,
    lines: [...scene.lines, ...(stands?.lines || [])].map(line => ({ ...line })) };
}

export function tournamentStoryDialogue(cs, event, random = Math.random, context = {}) {
  const chapter = [1, 2, 3, 4].includes(cs.chapter) ? cs.chapter : 1;
  // 第4章は試飲の講評を持たない（結果の盤と ch4_final が担う）。上園・博士の行を世界大会へ出さない。
  if (chapter === 4 && event === "tasting") throw new Error("第4章の大会演出に試飲の講評はありません");
  const ingredients = Object.entries(cs.mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0);
  const flavors = ingredients.map(([id, g]) => `${DB.flavorById[id]?.short_name || id} ${g}g`).join("、");
  // 試飲の感想（aroma_*）では配合カードを読み上げない。メーカー略称とg数を落とし、多い順の主役2種だけを言う。
  const aromaFlavors = ingredients.slice().sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => leafName(id)).join("と");
  const ids = [];
  if (event === "opening") ids.push(`opening_${chapter}`);
  // 第2章の提供後の掛け合いは、画面の票と提供の実績に合わせて組み立てる（第1章の naruTastingLine と同じ考え方）。
  else if (event === "interlude1" && chapter === 2) ids.push(`interlude1_2_ageha_${agehaServedVotes(context.progress)}`,
    "interlude1_2_mid", `interlude1_2_hajime_${hajimeServedState(cs)}`);
  // 第4章の提供後と調整1回目の後は、直前の途中順位（はじめの順位・先頭・持ち点の並び）だけを語る。
  // なるが先頭と言うのは、実際になるが先頭のときだけ（更新前に始めた途中の票ありの試合。正本は2026-12-12に「中盤、なるの甘い香りに客席が振り返り、はじめが焦りそうになる」へ改めた）。
  // 持ち点が同じで、その回の出来の差で上に出ているだけなら「先頭に並んだ」と言う（tied）。
  // はじめも同じ持ち点なら「並ばれた」、なるの方が多ければ「前に」と焦りかける（level）。
  // 最終評価だけの試合（FVO03）は途中の票も順位も無い。なるの一台の出来が上のときだけ、客席の反応で焦りかける。
  else if (event === "interlude1" && chapter === 4) {
    if (context?.finalOnly) ids.push(`interlude1_4_final${context.naruAhead ? "_naru" : ""}`);
    else if (context?.rank !== 1 && context?.leader === "naru") ids.push(`interlude1_4_naru${context?.tied ? "_tie" : ""}`,
      `interlude1_4_naru_${context?.level ? "level" : "ahead"}`);
    else ids.push(`interlude1_4_${context?.rank === 1 ? "lead" : "chase"}`);
    ids.push("interlude1_4");
  } else if (event === "interlude2" && chapter === 4) {
    if (context?.finalOnly) { if (context.naruAhead) ids.push("interlude2_4_final_naru"); }
    else if (context?.rank !== 1 && context?.leader === "naru") ids.push(`interlude2_4_naru${context?.tied ? "_tie" : ""}`);
    ids.push("interlude2_4");
  }
  // 第1章の優勝の流れは、ch1_tournament_judging の後にみんととアダムの待ち時間を読む（結果は言わない）。
  else if (event === "preresult" && chapter === 1 && context?.win === true) ids.push("preresult_1_win");
  else if (TOURNAMENT_BANTER_EVENTS.includes(event) || event.startsWith("interlude")) ids.push(`${event}_${chapter}`);
  else if (event === "packed") ids.push("packed_intro", `pack_${PACKING[cs.pack] ? cs.pack : "normal"}`,
    ingredients.length > 1 ? "mix_blend" : "mix_single", "packed_end");
  else if (event === "waiting") ids.push(`waiting_${chapter}`, `crowd_${Math.min(2, Math.max(0, Math.floor(random() * 3)))}`);
  else if (event === "tasting") {
    const bands = temperatureBands(cs), pull = cs.pull;
    const ideal = result => temperatureStateAtFinish(result, bands) === true;
    const cares = cs.careHistory || [], last = cares.at(-1);
    const aroma = cs.tournamentStory?.servedAroma;
    ids.push("tasting_intro", !Number.isFinite(aroma) ? "aroma_unknown" : aroma >= 65 ? "aroma_good" : "aroma_work");
    if (Number.isFinite(pull?.temp)) ids.push(ideal(pull) ? "serve_good" : tooHot(pull, bands) ? "serve_hot" : "serve_cold");
    ids.push(cares.length !== careRounds(cs) || !Number.isFinite(last?.temp) ? "care_incomplete"
      : ideal(last) ? ideal(pull) && cares.every(ideal) ? "care_steady" : "care_recovered"
        : tooHot(last, bands) ? "care_hot" : "care_cold", "tasting_end");
  } else throw new Error(`不明な大会演出: ${event}`);
  return {
    dialogue_id: `tournament_craft_${chapter}_${event}`,
    lines: ids.flatMap(id => {
      const sceneId = sceneIdFor(chapter, id);
      const scene = craftScene(cs, sceneId);
      if (!scene) throw new Error(`大会演出の台本がありません: ${id}`);
      const named = id.startsWith("aroma_") ? aromaFlavors : flavors;
      return scene.lines.map(line => ({ ...line, text: line.text
        .replaceAll("{flavors}", named).replaceAll("{packing}", PACKING[cs.pack] || PACKING.normal) }));
    }),
  };
}
