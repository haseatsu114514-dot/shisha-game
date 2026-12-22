// 配合の話の再生（RCE01・RCE08）。判定と頻度は daily/mix-ideas-model.js。
// 来店・外出・休養を終えた後に一本だけ短く読む（daily/calendar.js）。レシピは渡さず、記帳も通知もしない。
// 代金・体力・能力・好感度は来店のまま増やさない。中断・LOADでは何も残さない。保存は行動の精算に任せる。
// 台詞は data/dialogue/mix_ideas.json。寝る前の家シーシャの途中の思いつき（RCE06）もここで選び、
// その夜の台本に差し込む行を daily/home-shisha.js へ渡す。
import { state } from "../core/state.js";
import { DB } from "../core/data.js";
import { affinityLevel } from "../core/stats.js";
import { readDialogues } from "../core/chapter-data.js";
import { play, isPlaying, readLineCount } from "../vn/engine.js";
import { on } from "../core/bus.js";
import { tasteDistant } from "./taste-distant.js";
import { isRainy } from "./weather.js";
import { calmVisit, homeIdeasFor, HOME_IDEA_DAY_FLAG, ideaSceneId, ideaScenes, mixIdeaAt, settleIdea, visitSnapshot } from "./mix-ideas-model.js";

// 検査用: 店を訪ねるほかの検査の流れを変えないよう、居合わせる人と同じ切り替え（browser の support.mjs が既定で
// "suien_roamers" を "off" にする）で止める。この話の検査だけ "suien_mix_ideas" を "on" にして外す
// （居合わせる人の検査は "off" で止められる）。遊ぶ時は使わない。
const switchedOff = () => {
  try {
    const store = globalThis.localStorage;
    const own = store?.getItem("suien_mix_ideas");
    return own === "off" || own !== "on" && store?.getItem("suien_roamers") === "off";
  } catch { return false; }
};

let loading = null, active = false;
async function loadScenes() {
  const ids = ideaScenes();
  if (ids.every(id => DB.dialogues[id]?.lines?.length)) return;
  loading ||= readDialogues("mix_ideas", ids).then(found => { Object.assign(DB.dialogues, found); })
    .catch(error => { loading = null; throw error; });
  await loading;
}

/** 行動の前に取る控え（daily/calendar.js）。家で休む日は、初めての場所として扱わない。 */
export const beforeMixIdea = spot => visitSnapshot(readLineCount(), spot?.id === "rest" || Number.isFinite(state?.visitedDay?.[spot?.id]));

/** 行動を終えた後に、条件が合えば一本読む。読み終えたら true。place は行き先のID（tonari の客席は "tonari_seat"）。 */
export async function mixIdeaAfter(place, before, { bg } = {}) {
  const owner = state;
  const due = () => mixIdeaAt(owner, place, { numb: tasteDistant(owner), rain: isRainy(), heartOf: affinityLevel });
  if (active || isPlaying() || switchedOff() || !calmVisit(before, readLineCount()) || !due()) return false;
  try { await loadScenes(); } catch { return false; } // 寄り道の会話。読めなければ出さない（行動は済んでいる）
  if (state !== owner || isPlaying()) return false;
  const idea = due();
  const scene = idea && DB.dialogues[ideaSceneId(idea.id)];
  if (!scene?.lines?.length) return false;
  // 途中でLOAD・タイトルへ戻ったら、会話を止めて何も残さない
  const controller = new AbortController();
  const unsubscribe = on("hud", () => { if (state !== owner) controller.abort(); });
  active = true;
  try {
    const result = await play(scene, { ...(bg && !scene.metadata?.bg ? { bg } : {}), signal: controller.signal });
    if (state !== owner || controller.signal.aborted || !result || result.cancelled) return false;
    settleIdea(owner, idea);
    return true;
  } finally {
    active = false;
    unsubscribe();
    controller.abort();
  }
}

const leafName = id => {
  const flavor = DB.flavorById[id];
  return String(flavor?.short_name || flavor?.name || id).split(" ").pop();
};

/**
 * 家シーシャの途中の思いつき（RCE06）。{ idea, lines } か null。lines は今夜の台本（homeShishaDialogue）へ差し込む行で、
 * {leaf} は今夜いちばん多く入れた葉の名前。今夜の配合には触れない（良し悪しも、直し方も言わない。RCP02・RCP03）。
 */
export async function homeMixIdea(mix, { rain = false, random = Math.random } = {}) {
  const owner = state;
  if (switchedOff() || tasteDistant(owner)) return null;
  const list = homeIdeasFor(owner, { rain });
  const idea = list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  if (!idea) return null;
  try { await loadScenes(); } catch { return null; }
  const scene = DB.dialogues[ideaSceneId(idea.id)];
  if (state !== owner || !scene?.lines?.length) return null;
  const leaf = leafName(Object.keys(mix).sort((a, b) => mix[b] - mix[a])[0]);
  return { idea, lines: scene.lines.map(line => ({ ...line, text: line.text.replaceAll("{leaf}", leaf) })) };
}

/** その夜の台本を読み終えた時に、読んだ印と日を残す。 */
export const settleHomeMixIdea = (owner, { idea }) => settleIdea(owner, idea, HOME_IDEA_DAY_FLAG);
