// アワードの報酬（#4619・2026-12-03 オーナー「アワード解放の報酬もそれぞれ書いとこう　盤の火とか経験値とかお金とかフレーバーとか」
// 「アワードメニューから受け取る感じで」）。中身は core/awards-data.js の reward。
// - 受け取りは全セーブで1回だけ（アワードの記録 suien_remake_awards_v1 の claimed）。フレーバーなどは今のセーブに渡し、スタンプは受け取り記録から全セーブで解放する。
// - 受け取る場所: ゲーム中の MENU →「アワード」（daily/menu.js の MENU_AWARDS → scenes/gallery.js の openAwards）。タイトルのギャラリーは見るだけ。
// - フレーバーはその章で売っている物だけ（data/flavors.json の chapter_min より前の章では、その章まで待つ）。
import { state, save } from "./state.js";
import { DB } from "./data.js";
import { addMoney } from "./stats.js";
import { gainExp, giveRewardFire } from "./growth.js";
import { growthEnabled } from "./growth-mode.js";
import { AWARD_BY_ID } from "./awards-data.js";
import { HIDANE_NAME } from "./growth-board-data.js";
import { readAwards, markAwardClaimed } from "./awards.js";
import { giveRamune, RAMUNE } from "./ramune.js";
import { MAX_MONEY } from "./rules.js";
import { grantKujiTickets } from "../daily/kuji-tickets.js";

// 盤の火の名前（core/growth-board-data.js の HIDANE_NAME と同じ。ふつうの火種と、色の火の紅火・蒼火・翠火）
const FIRE = HIDANE_NAME;
/** フレーバー1箱のグラム（daily/shop.js の FLAVOR_BOX_GRAMS と同じ。店の部品を読み込まずに済むよう写す。test/awards.mjs が照合する） */
export const REWARD_BOX_GRAMS = 50;
/** 在庫に足す（daily/shop.js の addFlavorStock と同じ決まり: 在庫のグラムを増やし、持ったことのある味に加える） */
function addStock(s, id, grams) {
  s.flavorStock = s.flavorStock || {};
  s.flavorStock[id] = Math.max(0, (s.flavorStock[id] || 0) + grams);
  if (grams > 0 && Array.isArray(s.flavors) && !s.flavors.includes(id)) s.flavors.push(id);
}
const flavorName = id => DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id;
const flavorChapter = id => Number(DB.flavorById?.[id]?.chapter_min) || 1;
const prizeRoom = () => MAX_MONEY - (Number(state?.money) || 0);

/** 一覧の絵と受け取り通知の文面で、報酬の種類・名前・数量を揃える。 */
export function rewardItems(reward = {}) {
  const items = [];
  if (reward.purikuraStamps?.length) {
    items.push({ kind: "purikura", text: `プリクラスタンプ${reward.purikuraStamps.length}個` });
  }
  for (const kind of ["any", "body", "sense", "wisdom"]) {
    if (reward[kind] > 0) items.push({ kind, text: `${FIRE[kind]}${reward[kind]}` });
  }
  if (reward.exp > 0) items.push({ kind: "exp", amount: reward.exp, text: `経験値${reward.exp.toLocaleString("ja-JP")}` });
  if (reward.money > 0) items.push({ kind: "money", amount: reward.money, text: `賞金 ${reward.money.toLocaleString("ja-JP")}円` });
  for (const [flavorId, boxes] of Object.entries(reward.flavors || {})) {
    if (boxes > 0) items.push({ kind: "flavor", flavorId, text: `${flavorName(flavorId)}${boxes}箱` });
  }
  if (reward.kuji > 0) items.push({ kind: "kuji", text: `くじ券${reward.kuji}枚` });
  if (Object.hasOwn(RAMUNE, reward.ramune)) {
    const item = RAMUNE[reward.ramune];
    items.push({ kind: "ramune", image: item.image, text: `${item.name}1個` });
  }
  return items;
}
export const rewardParts = reward => rewardItems(reward).map(item => item.text);
export const rewardText = reward => rewardParts(reward).join("・");
export const hasReward = reward => rewardItems(reward).length > 0;

/** スタンプは受け取り記録から解放する。実装前に受け取った絆の報酬も、全セーブで使える。 */
export function unlockedPurikuraStampIds(ledger = readAwards()) {
  return new Set(Object.keys(ledger.claimed).flatMap(id => AWARD_BY_ID[id]?.reward.purikuraStamps || []));
}

/** 受け取れるか。{ ok, reason }。reason は受け取れない時に札へ出す言葉。 */
export function claimStatus(id, ledger = readAwards()) {
  const award = AWARD_BY_ID[id];
  if (!award || !hasReward(award.reward)) return { ok: false, reason: "報酬なし" };
  if (!ledger.earned[id]) return { ok: false, reason: "未獲得" };
  if (Object.hasOwn(ledger.claimed, id)) return { ok: false, reason: "受け取り済み" };
  if (!state) return { ok: false, reason: "ゲーム中の MENU で受け取れる" };
  const fire = ["any", "body", "sense", "wisdom", "exp"].some(key => award.reward[key] > 0);
  if (fire && !growthEnabled()) return { ok: false, reason: "心得の盤が開いてから" };
  const late = Object.keys(award.reward.flavors || {}).map(flavorChapter).find(n => n > (Number(state.chapter) || 1));
  if (late) return { ok: false, reason: `第${late}章から受け取れる` };
  if (award.reward.money > prizeRoom()) {
    const limit = (MAX_MONEY - award.reward.money).toLocaleString("ja-JP");
    return { ok: false, reason: `所持金が${limit}円以下で受け取れる` };
  }
  return { ok: true, reason: "" };
}

/** まとめて受け取る賞金は、今の所持金に収まる分だけ選ぶ。 */
export function claimableAwardIds(entries) {
  const ledger = readAwards();
  const ids = [];
  let room = prizeRoom();
  for (const { id, earned, claimed } of entries) {
    if (!earned || claimed || !claimStatus(id, ledger).ok) continue;
    const prize = AWARD_BY_ID[id].reward.money || 0;
    if (prize > room) continue;
    room -= prize;
    ids.push(id);
  }
  return ids;
}

/** 報酬を受け取り、記録とセーブを保存する。受け取った中身の言葉を返す（受け取れなければ null）。 */
export async function claimAward(id) {
  const award = AWARD_BY_ID[id];
  if (!claimStatus(id).ok) return null;
  const reward = award.reward;
  const label = `アワード「${award.name}」`;
  const fire = Object.fromEntries(["any", "body", "sense", "wisdom"].filter(key => reward[key] > 0).map(key => [key, reward[key]]));
  if (Object.keys(fire).length) giveRewardFire(fire, label);
  if (reward.exp > 0) gainExp(reward.exp, { key: "award", tag: "アワード", chapterScaled: true });
  if (reward.money > 0) addMoney(reward.money);
  for (const [flavor, boxes] of Object.entries(reward.flavors || {})) if (boxes > 0) addStock(state, flavor, boxes * REWARD_BOX_GRAMS);
  // くじ券（どのくじにも1枚500円分。くじのタブの「くじ券で◯連」で使う。daily/kuji.js）
  if (reward.kuji > 0) grantKujiTickets(reward.kuji, "award");
  if (reward.ramune) giveRamune(state, reward.ramune);
  markAwardClaimed(id);
  save({ force: !!reward.ramune });
  return rewardText(reward);
}
