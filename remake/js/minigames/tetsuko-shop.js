// いつもの道具は店の備品。買い物はその回の手元で選び、来訪の確定と同時に本編の所持金から支払う。
export const CAT_DECOR = Object.freeze([
  { id: "temari", prop: "ball", name: "鈴入り手まり", price: 600 },
  { id: "sashiko", prop: "cushion", name: "藍の刺し子座布団", price: 1200 },
]);
export const CAT_MEALS = Object.freeze([
  { id: "usual", name: "いつもの小皿", price: 0, arrival: .78, rare: 1 / 24 },
  { id: "fish", name: "お魚のごちそう", price: 240, arrival: .87, rare: 1 / 16 },
  { id: "bonito", name: "焼きかつおのおやつ", price: 800, arrival: .93, rare: 1 / 8 },
  { id: "tuna", name: "まぐろのお重", price: 3200, arrival: .97, rare: 1 / 4 },
]);
export const catMeal = id => CAT_MEALS.find(meal => meal.id === id);
const products = [...CAT_DECOR, ...CAT_MEALS.filter(item => item.price)];
const idsIn = (items, list) => Array.isArray(list) ? items.filter(item => list.includes(item.id)).map(item => item.id) : [];
export function readCatShop(raw) {
  const owned = idsIn(CAT_DECOR, raw?.owned);
  return { owned, equipped: owned.filter(id => Array.isArray(raw?.equipped) && raw.equipped.includes(id)) };
}
export function catWallet(money, shop) {
  return { ...readCatShop(shop), balance: Math.max(0, Math.floor(Number(money) || 0)), purchases: [] };
}
export function orderCatItem(wallet, id) {
  const item = products.find(product => product.id === id);
  if (!item || wallet.owned.includes(id) || wallet.purchases.includes(id) || wallet.balance < item.price
    || !item.prop && wallet.purchases.some(purchase => !!catMeal(purchase))) return false;
  wallet.balance -= item.price;
  wallet.purchases.push(id);
  if (item.prop) wallet.owned.push(id);
  return true;
}
// 値段はカタログで再計算する。再適用・旧セーブ・所持金が途中で変わった時も未購入の品を付けない。
export function settleCatOrder(value, record, receipt, visitors) {
  const wallet = catWallet(value.money, record.shop);
  const canShop = !!visitors.visits.calico;
  const todayFood = visitors.foodDay === value.day + 1;
  for (const id of canShop && Array.isArray(receipt?.purchases) ? receipt.purchases : []) {
    if (!catMeal(id) || todayFood && visitors.meal === id) orderCatItem(wallet, id);
  }
  const spent = wallet.purchases.reduce((sum, id) => sum + products.find(item => item.id === id).price, 0);
  if (spent) value.money -= spent;
  if (visitors.meal && !(wallet.purchases.includes(visitors.meal) || record.visitors.foodDay === visitors.foodDay && record.visitors.meal === visitors.meal))
    delete visitors.meal;
  return readCatShop({ owned: wallet.owned, equipped: Array.isArray(receipt?.equipped) && canShop ? receipt.equipped : wallet.equipped });
}
