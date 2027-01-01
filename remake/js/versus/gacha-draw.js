// #6452 の一括抽選。保存が済むまで画面に結果を渡さない。金額と引ける枚数は表示と抽選で共通。
import { FLAVORS, PROGRESS_KEY, shortFlavor } from "./rules.js";
import { GACHA_CAST, gachaPool } from "./roster.js";

const flavorsLeft = progress => Object.keys(FLAVORS).filter(id => !progress.flavors.includes(id));

// 保存直後、別タブにはまだ古い localStorage が見えることがある。
// くじの獲得数は周回をまたいで必ず増える。同じ枚数からの抽選だけを結果確認まで押さえ、
// 新しい記録を読んだタブの次の抽選や、対戦報酬の保存は待たせない。
export function reserveDraw(progress, locks = globalThis.navigator?.locks) {
  if (!locks) return () => {}; // 非対応の環境でも保存時の進行照合は行う。
  const count = progress.unlocks.length + progress.extraFlavors.length;
  return new Promise((grant, reject) => {
    locks.request(PROGRESS_KEY + ":draw:" + count, { ifAvailable: true }, lock => {
      if (!lock) return grant(null);
      // ロックを取得した時点で呼び出し元に解放用の関数を渡す。
      return new Promise(release => grant(release));
    }).catch(reject);
  });
}

export function gachaAvailability(progress, { count = 1 } = {}) {
  const characters = gachaPool(progress).length;
  const flavors = flavorsLeft(progress).length;
  const remaining = characters + flavors;
  const free = !progress.gachaTutorial && characters > 0;
  const cards = Math.min(remaining, count === 10 && !free ? 10 : 1);
  const cost = free ? 0 : cards;
  const reason = progress.pendingGacha ? "pending" : !remaining ? "empty" : progress.coins < cost ? "coins" : null;
  return { characters, flavors, remaining, count: cards, cost, free, reason, canPull: !reason };
}

export function prizeInfo({ kind, id }) {
  if (kind === "character") return { kind, ...GACHA_CAST.find(row => row.id === id) };
  return { kind, id, name: shortFlavor(id) };
}

export function pullGacha(progress, { count = 1, random = Math.random, tutorial = false } = {}) {
  const reject = reason => ({ progress, prizes: [], prize: null, reason });
  const offer = gachaAvailability(progress, { count });
  if (offer.reason) return reject(offer.reason);
  if (tutorial && !offer.free) return reject("tutorial");
  const characters = gachaPool(progress);
  const flavors = flavorsLeft(progress);
  const take = list => list.splice(Math.floor(random() * list.length), 1)[0];
  const pendingGacha = [];
  const unlocks = [...progress.unlocks];
  const extraFlavors = [...progress.extraFlavors];
  const shelf = [...progress.flavors];
  for (let i = 0; i < offer.count; i++) {
    // 両方残る間は従来どおり選手45%。当たった札は同じ10連の残りからも除外する。
    if (offer.free || (characters.length && (!flavors.length || random() < .45))) {
      const { id } = take(characters);
      pendingGacha.push({ kind: "character", id });
      unlocks.push(id);
    } else {
      const id = take(flavors);
      pendingGacha.push({ kind: "flavor", id });
      extraFlavors.push(id);
      shelf.push(id);
    }
  }
  const next = { ...progress, coins: progress.coins - offer.cost, unlocks, extraFlavors, flavors: shelf,
    gachaTutorial: true, pendingGacha };
  const prizes = pendingGacha.map(prizeInfo);
  return { progress: next, prizes, prize: prizes[0], reason: null };
}
