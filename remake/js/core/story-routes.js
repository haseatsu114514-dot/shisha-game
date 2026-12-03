// 第3章以降の台本を接続するための純粋な選択関数。canReadOptionalStory と selectStoryEvening は第3章（ch3-story-wiring.js）
// から、selectStoryEvening は第4章の前夜（ch4-story-wiring.js）からも接続済み。selectStoryEnding は第5章のフィナーレ（ch5.js）から、
// selectPostEndingConflict は第5章の打ち上げ（ch5-party-plan.js）とスタッフロールの後（ch5.js・IR32）から接続済み。
// 正式名簿・場面IDは data/story_routes.json。所在と約束は章runnerが明示して渡す。
// 既存セーブの lovers を使い、好感度や不明な所在から恋人・到着を推測しない。
export function canReadOptionalStory(routes, state, sceneId, context = {}) {
  const optional = Object.values(routes.chapters).flatMap(chapter => chapter.optional || []);
  if (!optional.includes(sceneId)) return false;
  const required = routes.optional_requirements?.[sceneId] || {};
  return (required.contacts || []).every(id => (state.contacts || []).includes(id))
    && (required.seen || []).every(id => (context.completedScenes || []).includes(id));
}

export function selectStoryEvening(routes, state, context = {}) {
  const lovers = [...new Set(state.lovers || [])].filter(id => routes.heroine_ids.includes(id));
  const present = new Set(context.present || []);
  const local = lovers.filter(id => present.has(id)
    && Number(state.chapter) >= routes.romance[id].date_min_chapter);
  if (local.length >= routes.conflict.minimum_present_lovers) {
    const near = routes.near_conflict;
    if (Number(state.chapter) === near.chapter && present.has(near.interrupter)) {
      return {
        kind: "near_conflict", participants: local,
        scenes: [near.open, ...local.map(id => routes.romance[id].near_conflict), near.close],
        deferred: local,
      };
    }
    // 本格的な話し合いはエンディング後。別会場にスティーブを出現させない。
    return {
      kind: "overlap", participants: local, scenes: [near.overlap],
    };
  }
  const id = context.selected;
  const eligible = id && local.includes(id) && (context.accepted || []).includes(id)
    && Number(state.chapter) >= routes.romance[id].date_min_chapter
    && !(context.unresolved || []).includes(id)
    && !state.flags?._story_shuraba_unresolved;
  return eligible
    ? { kind: "date", participants: [id], scenes: [routes.romance[id].date] }
    : { kind: "rest", participants: [], scenes: [] };
}

export function selectStoryEnding(routes, state, context = {}) {
  const lovers = [...new Set(state.lovers || [])].filter(id => routes.heroine_ids.includes(id));
  const pending = lovers.length > 1 || (context.unresolved || []).length > 0
    || !!state.flags?._story_shuraba_unresolved;
  const id = lovers[0];
  const reunion = lovers.length === 1 && (context.present || []).includes(id)
    && (context.accepted || []).includes(id);
  // 共通の賄い（ending.normal）は誰でも読む。恋人が一人で会える時は、置き換えずに、その後へ後日談を続ける（STK11）。
  // 分岐の条件（複数交際・未解決の修羅場は後日談を読まない）は変えていない。
  const epilogue = !pending && reunion ? [routes.romance[id].epilogue] : [];
  return [routes.ending.start, routes.ending.normal, ...epilogue, routes.ending.daily];
}

// 修羅場の反応（romance[id].conflict）を読む並び。弱い怒りから強い怒りへの固定順（2026-12-03 オーナー決定・Issue #4690）。
// その場にいる恋人だけを、この順で読む。恋人になった順・隣に座った席には左右されない（打ち上げとスタッフロールの後で同じ並び）。
export const CONFLICT_REACTION_ORDER = Object.freeze(["rio", "mashiro", "noor", "samechan", "minto", "ageha", "hiyori", "tsumugi"]);
const reactionRank = id => {
  const at = CONFLICT_REACTION_ORDER.indexOf(id);
  return at < 0 ? CONFLICT_REACTION_ORDER.length : at;
};
/** 反応の並びに並べ替える（表に無い id は、元の順のまま最後に回す）。 */
export const conflictReactionOrder = ids => [...ids].sort((a, b) => reactionRank(a) - reactionRank(b));

// ending_daily_smoke とスタッフロールの後に呼ぶ。前夜の茶化しとは別の場面。
// unresolved は修羅場で傷ついた恋人（location_contract.unresolved）。context.unresolved は先に修羅場を済ませた恋人。
// talks はその一人ずつの話し直し（romance[id].talk）を unresolved と同じ順に並べたもの。読み終えた人から解除する（runner 側）。
// participants・unresolved・talks は恋人になった順のまま。反応の場面だけを CONFLICT_REACTION_ORDER の順で読む。
export function selectPostEndingConflict(routes, state, context = {}) {
  const lovers = [...new Set(state.lovers || [])].filter(id => routes.heroine_ids.includes(id));
  const local = lovers.filter(id => (context.present || []).includes(id));
  const talks = ids => ids.map(id => routes.romance[id]?.talk).filter(Boolean);
  if (local.length >= routes.conflict.minimum_present_lovers) {
    const unresolved = [...new Set([...(context.unresolved || []), ...local])];
    return {
      kind: "conflict", participants: local,
      scenes: [routes.conflict.open, ...conflictReactionOrder(local).map(id => routes.romance[id].conflict),
        routes.conflict.close, routes.conflict.pending_ending],
      unresolved, talks: talks(unresolved),
    };
  }
  const unresolved = [...new Set(context.unresolved || [])];
  const pending = lovers.length > 1 || unresolved.length > 0
    || !!state.flags?._story_shuraba_unresolved;
  return pending
    ? {kind: "pending", participants: [], scenes: [routes.conflict.pending_ending], unresolved, talks: talks(unresolved)}
    : {kind: "none", participants: [], scenes: [], unresolved: [], talks: []};
}
