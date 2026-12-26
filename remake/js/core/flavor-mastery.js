// 味の系統ごとの熟練度。ミントとクールミントなどは経験を共有する。
// growth.js が熟練度の倍率と配合の技を登録する。状態のロードから育成やUIへ依存を逆流させない。
export const masteryHooks = { multiplier: () => 1, blend: () => null };
export const MASTERY_THRESHOLDS = [0, 6, 18, 36, 60];
// その★で新しく分かる葉の情報（★1は買ったばかり。札の中身は craft/flavor-knowledge.js・2026-12-04 FMI01〜03）
export const MASTERY_UNLOCKS = Object.freeze({
  2: "熱の合わせ方",
  3: "特徴の正確な強さと適温幅",
  4: "得意な温度帯の詳しいところ",
  5: "葉の持ち",
});
const MASTERY_MAX_XP = MASTERY_THRESHOLDS.at(-1);
export const flavorFamily = (id, flavors = {}) => flavors[id]?.family || id;
// 廃止した缶の在庫は同じ味の現行品へ。市販の苺と大会支給の苺は在庫を分ける。
export const RETIRED_FLAVOR_IDS = Object.freeze({
  dobaj_double_apple: "double_apple", absal_double_apple: "double_apple",
  dobaj_mint: "mint", absal_mint: "mint",
  // 没にした単品（AIU37）。どちらもダブルアップルの香りの元なので、手持ちと経験はダブルアップルへ
  licorice: "double_apple", anise: "double_apple",
  // ガーデニアはフラワーミックスに改名した（AIU38）
  gardenia: "flower_mix",
});
// あとから family を付けた味の旧キー → 今の系統のキー。旧セーブの経験値を読み込み時に移す（state.js）。
// dark_earlgrey は #3509（2026-11-12）で他のアールグレイと同じ系統になった。
export const RENAMED_MASTERY_KEYS = Object.freeze({
  ...RETIRED_FLAVOR_IDS, afsahr_strawberry: "strawberry",
  dark_earlgrey: "earlgrey",
  nightside_blast_mint: "mint", cool_mint: "mint",
  dark_chocolate: "chocolate", ice_lemon: "lemon",
});
export const masteryXp = (s, id, flavors = {}) => Math.min(MASTERY_MAX_XP, Math.max(0, Number(s?.flavorMastery?.[flavorFamily(id, flavors)]) || 0));
export const masteryLevel = (s, id, flavors = {}) => MASTERY_THRESHOLDS.filter(x => masteryXp(s, id, flavors) >= x).length;
export function masteryLabel(s, id, flavors = {}) {
  const level = masteryLevel(s, id, flavors);
  return `熟練度 ${"★".repeat(level)}${"☆".repeat(5 - level)}${level === 5 ? " MAX" : ""}`;
}
export function gainFlavorExperience(s, mix, budget, flavors = {}, { growth = true, story = false } = {}) {
  const valid = Object.entries(mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0);
  const total = valid.reduce((sum, [, g]) => sum + g, 0);
  if (!total || !Number.isFinite(budget) || budget <= 0) return [];
  if (growth) budget *= masteryHooks.multiplier(s);
  // 同系統の銘柄をまとめ、全ての判定に加算前の★を使う。今回★3・★5になった味は次の一台から。
  const families = new Map();
  for (const [id, grams] of valid) {
    const family = flavorFamily(id, flavors);
    families.set(family, (families.get(family) || 0) + grams);
  }
  const parts = Array.from(families, ([id, grams]) => ({ id, grams, before: masteryLevel(s, id), xp: masteryXp(s, id) }));
  const skills = growth && !story ? masteryHooks.blend(s) : null;
  const note = skills?.note && parts.some(part => part.before >= 3);
  // ★5の取り分の半分までを残りの葉に配合比で分ける。受け取りは元の取り分まで。
  // 1gの葉が総取りせず、同系統の分割や並び順でも結果を変えない。
  const mastered = skills?.inherit ? parts.reduce((sum, part) => sum + (part.before === 5 ? part.grams : 0), 0) : 0;
  const learning = total - mastered;
  const transfer = learning > 0 ? Math.min(1, mastered / 2 / learning) : 0;
  s.flavorMastery ||= {};
  return parts.map(({ id, grams, before, xp }) => {
    const share = xp === MASTERY_MAX_XP ? 0 : budget * grams / total * (1 + transfer);
    const gain = note && before === 1 ? share * 1.5 : share;
    s.flavorMastery[id] = Math.min(MASTERY_MAX_XP, Math.round((xp + gain) * 1000) / 1000);
    // 配分、心得の倍率、上限を反映した実際の加算分。通知では再計算しない。
    const delta = Math.round((s.flavorMastery[id] - xp) * 1000) / 1000;
    return { id, before, level: masteryLevel(s, id), delta };
  });
}
// まかないの自主練習と家シーシャだけ。配合で分ける前に倍率を掛け、全て★5なら次の一台に残す。
export function gainPracticeMastery(s, mix, budget, flavors = {}) {
  const bonus = s.consumableEffects?.chai;
  const boosted = bonus === 10 || bonus === 20;
  const gains = gainFlavorExperience(s, mix, boosted ? budget * (100 + bonus) / 100 : budget, flavors);
  if (boosted && gains.some(({ delta }) => delta > 0)) delete s.consumableEffects.chai;
  return gains;
}
export const BATTLE_MASTERY_PER_GRAM = 0.2;
export const BATTLE_MASTERY_MAX = 2.4;
/** 一対一と大会で勝ったときだけ。使った配合の総量に応じて、勝利確定の保存と同時に加える（#5902）。 */
export function gainBattleMastery(s, mix, flavors = {}) {
  const total = Object.values(mix || {}).reduce((sum, g) => sum + (Number.isFinite(g) && g > 0 ? g : 0), 0);
  if (!total) return [];
  return gainFlavorExperience(s, mix, Math.min(total * BATTLE_MASTERY_PER_GRAM, BATTLE_MASTERY_MAX), flavors);
}
// 旧版では同じ人の味の話が複数回に分かれていた。第4回へ移した後も、
// 旧セーブで受け取った分だけを差し引いて、残りだけを受け取れるようにする。
export const FOURTH_FLAVOR_LESSONS = {
  ch1_naru_fourth: [
    ["ch1_naru_first", { vanilla: 1 }],
    ["ch1_naru_third", { vanilla: 1 }],
  ],
  ch1_rio_fourth: [
    ["ch1_rio_second", { rose: 1, lychee: 1 }],
    ["ch1_rio_repeat", { blueberry: 1 }],
  ],
  ch2_kumicho_fourth: [["ch2_kumicho_second", { dragonfruit: 1 }]],
  ch2_kuraudo_fourth: [["ch2_kuraudo_first", { rose: 1 }]],
};
// 会話の最後まで読んだ回だけ。好感度や過去の訪問回数から補完しない。
export function learnFlavorStory(s, dialogue, flavors = {}, options = {}) {
  const lesson = dialogue?.metadata?.flavor_lesson;
  const key = dialogue?.dialogue_id;
  if (!key || !lesson || s.flavorLessons?.includes(key)) return [];
  const grant = mix => gainFlavorExperience(s, mix, 12, flavors, { ...options, story: true });
  // 旧セーブの補完では当時の配合を使い、今の会話で味が変わった場合は台本の配合を使う。
  const former = FOURTH_FLAVOR_LESSONS[key]?.filter(([, mix]) => Object.keys(mix).every(id => Object.hasOwn(lesson, id)));
  if (former?.length) {
    const received = s.flavorLessons || [];
    const gains = former.filter(([id]) => !received.includes(id)).flatMap(([, mix]) => grant(mix));
    (s.flavorLessons ||= []).push(key);
    return gains;
  }
  (s.flavorLessons ||= []).push(key);
  return grant(lesson);
}
// ゲーム内の調整値。使い慣れた葉ほど予測と仕上げが安定する（葉の情報も熟練度で分かっていく・craft/flavor-knowledge.js）。
// 配合の重さで平均するため、熟練した葉を少量足しても一杯全体の効果にはならない。
// 効き目の上限（全部の葉がMAXの時）。葉の特徴の札にも同じ値を書く（flavor-knowledge.js）。
export const MASTERY_EFFECT_MAX = Object.freeze({ tournament: 8, aroma: 6 });
export function mixMasteryProfile(s, mix, flavors = {}) {
  const entries = Object.entries(mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0);
  const largest = entries.reduce((max, [, g]) => Math.max(max, g), 0);
  const total = entries.reduce((sum, [, g]) => sum + g / largest, 0);
  const weighted = total ? entries.reduce((sum, [id, g]) => sum + (masteryLevel(s, id, flavors) - 1) / 4 * (g / largest) / total, 0) : 0;
  const progress = Math.max(0, Math.min(1, weighted));
  return {
    level: 1 + 4 * progress,
    progress,
    bonus: MASTERY_EFFECT_MAX.tournament * progress,
    aromaBonus: MASTERY_EFFECT_MAX.aroma * progress,
    forecastGain: .45 * progress,
  };
}
export function masteryBonus(s, mix, flavors = {}) {
  return mixMasteryProfile(s, mix, flavors).bonus;
}

// 毎日3種類・各6g。日付と保存済みseedで固定し、出入りやLOADで再抽選しない。
const LEFTOVERS = ["double_apple", "mint", "blueberry", "orange", "vanilla", "peach", "lemon", "grape"];
export function staffFlavors(s) {
  const index = Math.abs((s.weatherSeed || 0) + s.day + (s.chapter || 1) * 3) % LEFTOVERS.length;
  return [0, 2, 4].map(n => LEFTOVERS[(index + n) % LEFTOVERS.length]);
}
export const masteryDay = s => `${s.chapter}:${s.day}`;
export function staffStock(s, id) {
  if (!staffFlavors(s).includes(id)) return 0;
  return Math.max(0, 6 - (s.staffPractice?.day === masteryDay(s) ? s.staffPractice.used?.[id] || 0 : 0));
}
export function spendPracticeMix(s, mix) {
  const staff = {}, own = {};
  for (const [id, grams] of Object.entries(mix)) {
    if (!Number.isFinite(grams) || grams < 0) return null;
    staff[id] = Math.min(grams, staffStock(s, id));
    own[id] = grams - staff[id];
    if (own[id] > (s.flavorStock[id] || 0)) return null;
  }
  if (s.staffPractice?.day !== masteryDay(s)) s.staffPractice = { day: masteryDay(s), used: {} };
  for (const id of Object.keys(mix)) {
    s.staffPractice.used[id] = (s.staffPractice.used[id] || 0) + staff[id];
    s.flavorStock[id] = Math.max(0, (s.flavorStock[id] || 0) - own[id]);
  }
  return { staff, own };
}
