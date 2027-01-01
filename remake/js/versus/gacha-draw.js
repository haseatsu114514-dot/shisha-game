// #6452 の一括抽選。保存が済むまで画面に結果を渡さない。金額と引ける枚数は表示と抽選で共通。
import { FLAVORS, PROGRESS_KEY, shortFlavor } from "./rules.js";
import { GACHA_CAST, gachaPool, stagePool } from "./roster.js";

// 景品の種類と、残っている種類どうしの出やすさ。キャラとステージはレア。
const ODDS = { character: 35, stage: 25, flavor: 40 };
const prizesLeft = progress => ({
  character: gachaPool(progress).map(row => row.id),
  stage: stagePool(progress).map(row => row.id),
  flavor: Object.keys(FLAVORS).filter(id => !progress.flavors.includes(id)),
});

// 保存直後、別タブにはまだ古い localStorage が見えることがある。
// くじの獲得数は周回をまたいで必ず増える。同じ枚数からの抽選だけを結果確認まで押さえ、
// 新しい記録を読んだタブの次の抽選や、対戦報酬の保存は待たせない。
export function reserveDraw(progress, locks = globalThis.navigator?.locks) {
  if (!locks) return () => {}; // 非対応の環境でも保存時の進行照合は行う。
  const count = progress.unlocks.length + progress.stages.length + progress.extraFlavors.length;
  return new Promise((grant, reject) => {
    locks.request(PROGRESS_KEY + ":draw:" + count, { ifAvailable: true }, lock => {
      if (!lock) return grant(null);
      // ロックを取得した時点で呼び出し元に解放用の関数を渡す。
      return new Promise(release => grant(release));
    }).catch(reject);
  });
}

export function gachaAvailability(progress, { count = 1 } = {}) {
  const left = prizesLeft(progress);
  const remaining = Object.values(left).flat().length;
  const free = !progress.gachaTutorial && left.character.length > 0;
  const cards = Math.min(remaining, count === 10 && !free ? 10 : 1);
  const cost = free ? 0 : cards;
  const reason = progress.pendingGacha ? "pending" : !remaining ? "empty" : progress.coins < cost ? "coins" : null;
  return { remaining, count: cards, cost, free, reason, canPull: !reason };
}

export function prizeInfo({ kind, id }) {
  if (kind === "flavor") return { kind, id, name: shortFlavor(id) };
  const { name, shop, bg } = GACHA_CAST.find(row => row.id === id);
  return kind === "stage" ? { kind, id, name: shop, owner: name, bg } : { kind, id, name };
}

export function pullGacha(progress, { count = 1, random = Math.random, tutorial = false } = {}) {
  const reject = reason => ({ progress, prizes: [], prize: null, reason });
  const offer = gachaAvailability(progress, { count });
  if (offer.reason) return reject(offer.reason);
  if (tutorial && !offer.free) return reject("tutorial");
  const left = prizesLeft(progress);
  // 当たった札は、同じ10連の残りからも除外する。無くなった種類の分は、残りの種類で分け合う。
  function draw() {
    const kinds = offer.free ? ["character"] : Object.keys(ODDS).filter(kind => left[kind].length);
    let roll = kinds.length > 1 ? random() * kinds.reduce((sum, kind) => sum + ODDS[kind], 0) : 0;
    const kind = kinds.find(kind => (roll -= ODDS[kind]) < 0);
    return { kind, id: left[kind].splice(Math.floor(random() * left[kind].length), 1)[0] };
  }
  const pendingGacha = Array.from({ length: offer.count }, draw);
  const drawn = kind => pendingGacha.filter(card => card.kind === kind).map(card => card.id);
  const next = { ...progress, coins: progress.coins - offer.cost,
    unlocks: [...progress.unlocks, ...drawn("character")], stages: [...progress.stages, ...drawn("stage")],
    extraFlavors: [...progress.extraFlavors, ...drawn("flavor")], flavors: [...progress.flavors, ...drawn("flavor")],
    gachaTutorial: true, pendingGacha };
  const prizes = pendingGacha.map(prizeInfo);
  return { progress: next, prizes, prize: prizes[0], reason: null };
}
