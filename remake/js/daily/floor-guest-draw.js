import { hasMetCharacter } from "../core/title-art-unlock.js";

/** 0以上1未満の抽選値を使い、重みに応じて一人を選ぶ。 */
export function weightedGuest(list, sample, weightFor) {
  const weights = list.map(weightFor);
  let ticket = sample * weights.reduce((sum, weight) => sum + weight, 0);
  return list.find((_, index) => (ticket -= weights[index]) < 0) ?? list.at(-1);
}

const NAMED_GUEST_WEIGHTS = Object.freeze({
  tsumugi: 12, naru: 12, adam: 10, minto: 10, ageha: 11, rio: 10, hiyori: 11, samechan: 10,
  ayatori: 11, steve: 10, volk: 10, yoru: 12, noor: 12, da_silva: 11, master_hookah: 10, sheikh: 9, mashiro: 11,
});

export function namedGuestWeight(id, seen) {
  return (NAMED_GUEST_WEIGHTS[id] ?? 11) * (seen && !Object.hasOwn(seen, `named:${id}`) ? 2 : 1);
}


// 本編で名前・素性が明かされる章。既存の店番に専用注文がある人だけを登録する（#4992）。
// なる・アダム・あげは・神崎・クラウド・綾取・スティーブ・ヴォルクは characters.json の rival_ch*。
// ヴォルクの第2章の無名の姿は数えない。サメちゃんは第2章の店先で名乗り、試煙会のあとSHISHARKが開いてから通う（#5293・daily/samechan.js）。
const NAMED_GUEST_DEBUT = Object.freeze({
  tsumugi: 1, minto: 1, naru: 1, adam: 1, rio: 1, hiyori: 1,
  ageha: 2, kumicho: 2, kuraudo: 2, samechan: 2,
  ayatori: 3, steve: 3, volk: 3, yoru: 3, mashiro: 3,
  noor: 4, da_silva: 4, sheikh: 4, master_hookah: 4,
});
const NEVER = new Set(["tetsuko", "dr_charcoal", "shisha_9000", "hajime", "sumi", "mukai_master", "sensu"]);
const TONARI_REGULARS = new Set(["tsumugi", "minto"]);
const RIVALS = new Set(["naru", "adam", "ageha", "kumicho", "kuraudo", "ayatori", "steve", "volk"]);
const FROM_CHAPTER_FIVE = new Set(["sheikh", "da_silva", "master_hookah"]);

export function namedGuestChapterAllows(owner, id) {
  if (!owner || NEVER.has(id) || !Object.hasOwn(NAMED_GUEST_DEBUT, id)) return false;
  const debut = NAMED_GUEST_DEBUT[id];
  if (FROM_CHAPTER_FIVE.has(id)) return owner.chapter >= 5;
  if (TONARI_REGULARS.has(id) || RIVALS.has(id)) return owner.chapter >= debut;
  // 自分の店を開いてからtonariへ遊びに来る（店の話をするため。開店は第2章の試煙会の次の日）
  if (id === "samechan") return owner.chapter > debut || owner.chapter === debut && !!owner.flags?._shishark_opened;
  return owner.chapter > debut || owner.chapter === debut
    && (owner.phase === "cleared" || owner.flags?.[`_ch${debut}_cleared`] === true);
}

/**
 * 雨の営業に、本編の人物が遊びに来やすくなる分（百分率。いつもの20に足す。2026-12-11 オーナー「雨でも来るのは常連」・RNY01）。
 * 雨の営業になるのは、雨の日で、三回目（これまでの回数 nights が2）からの店番（tonari-floor-model.js の pickNight）。
 */
export const RAIN_VISITOR_BONUS = 15;

/**
 * 店舗固有の出勤・滞在時期と本編での解禁は別々に調べる。
 * 同行者は現地にいる既存ルートのみ。好感度判定は二重にしないが、章・除外条件は共通。
 * rainy＝その店に雨の営業があり、今日が雨か（来る条件は変えず、来やすさだけ上げる）。
 */
export function drawNamedGuest(owner, seed, nights, visitors, bonus = 0, {
  affinityLevel = () => 0, extraVisitorIds = [], companionVisitors, seenGuests, rainy = false,
} = {}) {
  if (nights < 1 || !owner) return null;
  const able = new Set();
  for (const who of Object.values(visitors || {})) {
    const id = who.id;
    if (!who.chapters.includes(owner.chapter) || !namedGuestChapterAllows(owner, id)) continue;
    const met = hasMetCharacter(owner, id) || id === "yoru" && owner.flags?._club_yoru_first_done;
    if (!TONARI_REGULARS.has(id) && (!met
      || who.requireAffinity !== false && affinityLevel(id) < 1)) continue;
    able.add(id);
  }
  for (const id of extraVisitorIds || []) {
    if (companionVisitors?.[id]?.chapters.includes(owner.chapter) && namedGuestChapterAllows(owner, id)) able.add(id);
  }
  if (!able.size) return null;
  const roll = ((seed >>> 5) ^ Math.imul((owner.day || 0) + 1, 0x9e3779b1)) >>> 0;
  const rain = rainy && nights >= 2 ? RAIN_VISITOR_BONUS : 0;
  return roll % 100 < 20 + bonus + rain ? weightedGuest([...able], (roll >>> 8) / 16777216, id => namedGuestWeight(id, seenGuests)) : null;
}

/**
 * お姉さんも栞も私服で遊びに来る。来店記録・抽選重みは同じ内部IDを使う。
 * 素性がつながっただけの旧セーブ（まだ本名を名乗っていない）は「みんと」のまま。
 */
export function namedGuestAlias(owner, id) {
  if (id !== "minto") return null;
  return owner?.flags?._minto_name_known ? "栞" : owner?.flags?._minto_identity_revealed ? "みんと" : "お姉さん";
}
