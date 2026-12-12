// いつもの道具は店の備品。買い物はその回の手元で選び、来訪の確定と同時に本編の所持金から支払う。
export const CAT_DECOR = Object.freeze([
  { id: "temari", prop: "ball", name: "鈴入り手まり", price: 600 },
  { id: "sashiko", prop: "cushion", name: "藍の刺し子座布団", price: 1200 },
]);
export const CAT_MEALS = Object.freeze([
  { id: "usual", name: "いつもの小皿", price: 0, servings: 1, arrival: .78, rare: 1 / 24 },
  { id: "fish", name: "お魚のごちそう", price: 240, servings: 1 },
  { id: "bonito", name: "焼きかつおのおやつ", price: 800, servings: 4 },
  { id: "tuna", name: "まぐろのお重", price: 3200, servings: 20 },
]);
export const catMeal = id => CAT_MEALS.find(meal => meal.id === id);

// 帰り道の案内も図鑑も、裏口に入る前は買い置きを読むだけ。
export function readVisitorFood(raw) {
  const foodDay = Number.isSafeInteger(raw?.foodDay) && raw.foodDay > 0 ? raw.foodDay : null;
  const meal = catMeal(raw?.meal || (raw?.richFood ? "fish" : null));
  if (!foodDay || !meal?.price) return { foodDay };
  // 食数を保存していなかった版でも、支払い済みの一皿は残す。
  const servings = Number.isSafeInteger(raw.servings) && raw.servings > 0 ? Math.min(raw.servings, meal.servings) : 1;
  return { foodDay, meal: meal.id, servings };
}

export function hasWaitingGuest(value) {
  const food = readVisitorFood(value.flags?._tetsuko_time?.visitors);
  return !!food.meal && food.foodDay <= value.day;
}

export function tetsukoBackdoorText(value) {
  return hasWaitingGuest(value)
    ? "小皿のそばで、てつこの隣にもう一匹。のんびり顔を洗っている。"
    : "帰りに裏口をのぞくと、看板猫のてつこがベンチで丸くなっている。";
}

// foodDay は次にお皿を出せる最初の日。何日空いても一度の立ち寄りで一食だけ使う。
export function setVisitorFood(visitors, day, meal, servings = meal?.servings) {
  visitors.foodDay = meal ? day : null;
  if (meal?.price) {
    visitors.meal = meal.id;
    visitors.servings = servings;
  } else {
    delete visitors.meal;
    delete visitors.servings;
  }
}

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
  // 在庫はセーブとカタログから復元する。会話だけの日は、前に買った分を減らさない。
  const previous = record.visitors;
  const stock = previous.foodDay && catMeal(previous.meal || "usual");
  const served = stock && previous.foodDay <= value.day && receipt?.servedMeal === stock.id;
  const left = stock ? (previous.servings ?? 1) - Number(served) : 0;
  const order = receipt && left === 0 && visitors.foodDay === value.day + 1 && catMeal(visitors.meal || "usual");
  for (const id of Array.isArray(receipt?.purchases) ? receipt.purchases : []) {
    if (catMeal(id) ? order?.id === id : canShop) orderCatItem(wallet, id);
  }
  const spent = wallet.purchases.reduce((sum, id) => sum + products.find(item => item.id === id).price, 0);
  if (spent) value.money -= spent;
  if (left > 0) setVisitorFood(visitors, served ? value.day + 1 : previous.foodDay, stock, left);
  else if (order && (!order.price || wallet.purchases.includes(order.id))) setVisitorFood(visitors, value.day + 1, order);
  else setVisitorFood(visitors, null, null);
  return readCatShop({ owned: wallet.owned, equipped: Array.isArray(receipt?.equipped) && canShop ? receipt.equipped : wallet.equipped });
}
