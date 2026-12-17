// 帰国後の tonari の打ち上げ（オーナー指定 2026-11-02「帰ってきてTonariで打ち上げ」）。
// 第4章で世界王者になって帰ってきた後、第5章の自由行動の始めに一度だけ。誰の隣に座るかを選ぶ。
//   - その場にいる恋人が2人以上: 隣に座った時に浮気がばれて修羅場。恋人ごとの反応（routes.romance[id].conflict）と
//     謝罪（routes.conflict.close＝shuraba_accountability。未解決の印 _story_shuraba_unresolved を立てる）を続けて読む
//     演出（2026-11-11）: 席ごとの引き金の場面（店の曲のまま）→ 声がかかった瞬間に曲が止まり、背景の色が落ちる →
//     恋人たちの視線のカットイン（台本の motion "gaze"）→ 打ち明け → 最初の反応から修羅場BGM → お開きの後に店の曲へ戻す
//   - 恋人が1人: その人の隣なら穏やかに。別の人の隣なら、離れた席から視線を感じる（修羅場にはしない）
//   - 恋人がいない: そのまま打ち上げを楽しむ
// その場にいるのは、会ったことのあるヒロイン全員（地元の店に集まる。第3章の東京・第4章のドバイの所在の規則とは別）。
// 判定は core/story-routes.js の selectPostEndingConflict（2人以上の恋人がその場にいる時の修羅場）を使う。
// 中断・LOADでは打ち上げを済ませた印を立てない（次に自由行動へ入る時に、始めから読み直す）。
import { state, save } from "../core/state.js";
import { DB, sceneBg } from "../core/data.js";
import { modal, setBg, toast, withSceneLoading } from "../core/ui.js";
import { playBgm, preloadBgm, stopBgm } from "../core/audio.js";
import { STORY_BGM, shurabaBgm } from "../core/story-audio.js";
import { setSceneMood } from "../core/scene-mood.js";
import { play } from "../vn/engine.js";
import { loadStoryRoutes, readDialogues } from "../core/chapter-data.js";
import { partyBeforeSeat, partyScenes, partySeat, SEAT_LABELS } from "./ch5-party-plan.js";

export const PARTY_FLAG = "_ch5_after_party"; // 打ち上げを読み終えた
export const PARTY_SEAT_FLAG = "_ch5_party_seat"; // 隣に座った人（"sumi" かヒロインのID）
// 打ち上げの修羅場で反応まで読んだ恋人（IDの配列。#2815）。スタッフロールの後（ch5-progress.js）は、この人たちだけを
// 反応済みとして話し直しへ送り、打ち上げの後に恋人になった相手とは区別する。修羅場にならなかった打ち上げでは立てない。
export const PARTY_CONFLICT_FLAG = "_ch5_party_conflict";
// 打ち上げの修羅場のお開きの後に、スミさんと二人の締め（shuraba_sumi_cover）を読んだ。立っていれば、スタッフロールの後には読まない
// （ch5-progress.js の chapterFivePostEndingPlan。二度読まない）。台本の導入の出し分けにも使うので、読み始める前に立て、中断したら外す。
export const PARTY_SUMI_COVER_FLAG = "_ch5_party_sumi_cover";
const BG = "bg_tonari_inside_night";
// 共通ローダーを使い、応答が返らない場合も他の章と同様に時間を区切る。
async function prepareParty() {
  const routes = await loadStoryRoutes();
  if (!routes.conflict) throw new Error("story_routes: 形式を確認してください");
  await loadScenes(routes);
  return routes;
}

const PARTY_SCENES = ["ch5_party_open", "ch5_party_seat_ask", "ch5_party_seat_sumi", "ch5_party_seat_friend", "ch5_party_seat_lover",
  "ch5_party_seat_away", "ch5_party_noor_call", "ch5_party_shuraba_open", "ch5_party_shuraba_close", "ch5_party_close"];
async function loadScenes(routes) {
  const conflicts = [routes.conflict.close, routes.conflict.aftercare, ...Object.values(routes.romance).map(entry => entry.conflict)].filter(Boolean);
  // 修羅場の引き金（席ごと）。席に座る恋人の分と、スミさんの隣・友人の隣
  const triggers = ["sumi", "friend", ...routes.heroine_ids.filter(id => !routes.romance[id]?.resident)].map(id => `ch5_party_trigger_${id}`);
  const scenes = [...PARTY_SCENES, ...triggers];
  // 章の開始時に読んだ修羅場の台本まで、打ち上げの再試行ごとに取り直さない。
  const missing = ids => ids.some(id => !DB.dialogues[id]?.lines?.length);
  const [party, shuraba] = await Promise.all([
    missing(scenes) ? readDialogues("ch5_party", scenes) : null,
    missing(conflicts) ? readDialogues("relationship_conflicts", conflicts) : null,
  ]);
  Object.assign(DB.dialogues, party, shuraba);
}

/** 打ち上げを一度だけ。true＝読み終えた（または済んでいる）。false＝中断・読み込み失敗（次に自由行動へ入る時にやり直す）。 */
export async function runAfterParty() {
  if (state?.chapter !== 5 || state.flags?.[PARTY_FLAG]) return true;
  const owner = state;
  let routes;
  while (state === owner) {
    try {
      routes = await withSceneLoading(prepareParty(), "打ち上げの会話を準備しています…");
      break;
    } catch {
      if (state !== owner) return false;
      const retry = await modal({
        title: "打ち上げの会話を読み込めませんでした",
        body: "地図に進んでも、次に自由行動を再開するときに打ち上げを読み直せます。",
        options: [{ label: "もう一度読み込む", value: true, primary: true, test: "party-retry" },
          { label: "地図に進む", value: false, test: "party-later" }],
      });
      if (!retry) return false;
    }
  }
  if (state !== owner) return false;
  const { url, tint } = sceneBg(BG, "night");
  await setBg(url, { tint });
  const read = async (id, options = {}) => {
    if (state !== owner) return false;
    const result = await play(id, options);
    return state === owner && !!result && !result.cancelled;
  };
  if (!await read("ch5_party_open")) return false;
  // 修羅場になる打ち上げでは、遠くの恋人のテレビ電話を席の前につなぐ（反応が「聞こえてた」と受ける・#2815）
  for (const id of partyBeforeSeat(routes, state)) if (!await read(id)) return false;
  // 誰の隣に座るかは、恋人が2人以上（席の恋人とテレビ電話の恋人）の時だけ選ぶ。0〜1人なら選ばせない（席は partySeat が決める）
  const choice = partySeat(routes, state);
  let seat = choice.seat;
  if (choice.ask) {
    if (!await read("ch5_party_seat_ask")) return false;
    seat = choice.options.length ? await modal({
      title: "誰の隣に座る？", body: "打ち上げの席。空いている席は、いくつかある。",
      options: [...choice.options.map(id => ({ label: `${SEAT_LABELS[id] || id}の隣`, value: id, test: `party-seat-${id}` })),
        { label: "スミさんの隣", value: "sumi", test: "party-seat-sumi" }],
    }) : "sumi";
  }
  if (!seat || state !== owner) return false;
  const plan = partyScenes(routes, state, seat);
  const conflict = plan.kind === "conflict";
  const conflictBgm = conflict ? shurabaBgm() : null;
  if (conflictBgm) void preloadBgm(conflictBgm);
  // 視線のカットインに出す人（その場にいる恋人。テレビ電話のヌールは画面越し）
  const options = conflict ? { cast: plan.participants.map(id => ({ id, remote: plan.remote.includes(id) })) } : {};
  let covered = false, finished = false;
  try {
    for (const id of plan.scenes) {
      // スミさんと二人の締め: 台本の導入を「打ち上げの後」に出し分けるため、読む前に印を立てる（中断したら finally で外す）
      if (conflict && id === routes.conflict.aftercare) {
        state.flags[PARTY_SUMI_COVER_FLAG] = true; covered = true;
        setSceneMood(""); playBgm(STORY_BGM.shopHome); // 修羅場の空気はお開きまで。スミさんとの二人は店の曲に戻す
      }
      // 声がかかった瞬間に店の曲を止め、背景の色を落とす。最初の反応から修羅場BGMを流す
      if (conflict && id === "ch5_party_shuraba_open") { stopBgm(0.2); setSceneMood("dread"); }
      if (conflict && id === plan.reactions[0]) playBgm(conflictBgm);
      if (!await read(id, options)) return false;
    }
    finished = true;
  } finally {
    if (covered && !finished && state === owner) delete state.flags[PARTY_SUMI_COVER_FLAG];
    if (conflict) {
      setSceneMood("");
      if (state === owner) playBgm(STORY_BGM.shopHome); // 中断（LOAD）した時は、読み込んだ側の曲に任せる
    }
  }
  state.flags[PARTY_FLAG] = true;
  state.flags[PARTY_SEAT_FLAG] = seat;
  if (conflict) {
    state.flags[PARTY_CONFLICT_FLAG] = [...plan.participants];
    // 話し直しが済むまで、恋人からの朝のLIME・誘いは届かない（daily/romance.js の loverMessages）
    toast("恋人たちからの連絡が、止まった。", { ms: 4200 });
  }
  save();
  return true;
}
