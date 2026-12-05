// 裏口に通う猫。記録には会った日数を残し、滞在中の猫や待ち時間は持ち越さない。
export const VISITORS = Object.freeze([
  { id: "calico", name: "トントン", coat: "三毛", likes: ["box", "cushion"], memo: "箱の縁を必ず二度たたく。どうやら検品しているらしい。", hint: "段ボール箱の縁に、小さな爪あとがふたつ。" },
  { id: "tuxedo", name: "パス", coat: "ハチワレ", likes: ["ball"], memo: "放った球は必ずてつこの足元へ。返ってくるまで片足を上げて待つ。", hint: "床にボールを置いて、少し待ってみよう。" },
  { id: "black", name: "ぬきあし", coat: "黒猫", likes: ["scratcher", "bed"], memo: "目が合うと固まる。よそを向くと、いつの間にか隣にいる。", hint: "爪とぎを置いて、静かにしていると……。" },
  { id: "kitten", name: "こまね", coat: "サバトラ", likes: ["tunnel", "ball"], memo: "てつこのまねが日課。伸びる前足は、いつも左右が逆。", hint: "いつもの子が、誰かを連れてくるかも。" },
  { id: "double_apple", name: "ダブアポ", flavor: "ダブルアップル", coat: "赤りんごと青りんごのぶち", likes: ["ball", "cushion"],
    mashiro: "ダブアポ、今日は赤いほっぺがよく見えるねぇ", mukai: "うちはシーシャ屋だ。変わった猫が来てもおかしくないさ",
    memo: "好物はりんご。座布団を右、左とふみふみして、てつこに真ん中を空ける。",
    hint: "丸いものを追いかけたあと、座布団でひと息つくのが好きらしい。" },
  { id: "grape", name: "グレープ", flavor: "グレープ", coat: "濃いぶどう色に薄紫の足先", likes: ["bed", "tunnel"],
    mashiro: "ムカイさん、グレープが今日も丸くなってるよぉ", mukai: "そこ、グレープのいつもの席だ。空けといてやれ",
    memo: "ひと眠りする時は、しっぽを鼻にかぶせる。てつこの声に、耳だけぴくり。",
    hint: "狭いところをくぐると、ふかふかの寝床で丸くなりたくなるらしい。" },
]);
export const visitorById = id => VISITORS.find(cat => cat.id === id);
export const regularVisitor = count => count >= 2;

export function readVisitors(raw) {
  const visits = {};
  for (const { id } of VISITORS) {
    const n = raw?.visits?.[id];
    if (Number.isSafeInteger(n) && n > 0) visits[id] = n;
  }
  const shot = raw?.photo;
  const cats = [...new Set(Array.isArray(shot?.cats) ? shot.cats : [])].filter(id => typeof id === "string" && Object.hasOwn(visits, id));
  return { visits, foodDay: Number.isSafeInteger(raw?.foodDay) && raw.foodDay > 0 ? raw.foodDay : null,
    appleDay: visits.double_apple && Number.isSafeInteger(raw?.appleDay) && raw.appleDay > 0 ? raw.appleDay : null,
    photo: cats.length >= 2 && Number.isSafeInteger(shot?.day) && shot.day > 0
      ? { day: shot.day, night: shot.night === true, cats } : null };
}

export function visitorYard(record, random) {
  return { record, random, seen: new Set(), guests: [], tick: 0, lure: null, gathering: false, tracks: false, firstFlavor: null };
}
export const knowsVisitors = session => session.stage >= 3 && !!session.yard.record.visits.calico;

/** その日のひとかけ。初めて好物を知った時だけ、はじめがアダムを思い出す。 */
export function offerVisitorApple(session) {
  const { record, guests } = session.yard;
  if (record.appleDay === session.day || !guests.some(cat => cat.id === "double_apple")) return null;
  const first = record.appleDay === null;
  record.appleDay = session.day;
  return {
    text: "りんごをひとかけ差し出すと、ダブアポは目を細めて、しゃくっとかじった。",
    thought: first ? "……なんか、アダムみたいだな" : null,
  };
}

function arrive(session, cat) {
  const yard = session.yard;
  if (!yard.seen.has(cat.id)) {
    if (cat.flavor && !yard.record.visits[cat.id]) yard.firstFlavor = cat;
    yard.record.visits[cat.id] = (yard.record.visits[cat.id] || 0) + 1;
    yard.seen.add(cat.id);
  }
  if (!yard.guests.some(guest => guest.id === cat.id))
    yard.guests.push({ id: cat.id, until: yard.tick + 5 + Math.floor(yard.random() * 3) });
}

function pickGuest(session, prop = null) {
  const { record, guests, random } = session.yard;
  const props = Object.values(session.props);
  const away = VISITORS.filter(cat => (cat.id !== "kitten" || record.visits.kitten) && !guests.some(guest => guest.id === cat.id));
  const favorites = away.find(cat => cat.flavor && (prop ? cat.likes.includes(prop) : !record.visits[cat.id]) &&
    cat.likes.every(id => props.includes(id)));
  if (favorites) return favorites;
  const ordinary = away.filter(cat => !cat.flavor && (!prop || cat.likes.includes(prop)));
  const flavors = away.filter(cat => cat.flavor && (!prop || cat.likes.includes(prop)));
  // 好物をふたつ揃えた時以外、気ままな来訪の約三分の一はフレーバーの毛色。
  // 小物ひとつで呼んだ時は、まずそれで遊ぶ普通の猫が応える。
  const useFlavor = !ordinary.length || (!prop && flavors.length && random() >= 2 / 3);
  const pool = useFlavor ? flavors : ordinary;
  const weights = pool.map(cat => 1 + (cat.likes.some(id => props.includes(id)) ? 4 : 0) +
    (regularVisitor(record.visits[cat.id]) ? 1 : 0));
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  return pool.find((cat, index) => (roll -= weights[index]) < 0);
}

function visit(session, cat, text) {
  if (!cat) return null;
  const yard = session.yard;
  const broughtKitten = cat.id !== "kitten" && regularVisitor(yard.record.visits[cat.id]) &&
    !yard.record.visits.kitten && yard.guests.length === 0;
  arrive(session, cat);
  if (broughtKitten) {
    arrive(session, visitorById("kitten"));
    return cat.name + "の後ろから、小さなサバトラがついてきた。";
  }
  return text;
}

/** 来ている猫に触れた時の、その子だけの遊び。ふれあいの回数は使わない。 */
export function visitorTrick(session, id) {
  if (!session.yard.guests.some(guest => guest.id === id)) return null;
  const props = Object.values(session.props);
  switch (id) {
    case "calico": return props.includes("box") ? "トントンが箱の縁を二度たたいた。合格らしい。" : "トントンが足場をとん、とん。納得して座り直した。";
    case "tuxedo": return props.includes("ball") ? "パスが球を転がす。てつこが前足で打ち返した。" : "パスは片足を浮かせたまま、球が来るのを待っている。";
    case "black": return "ぬきあしと目が合った。片足を上げたまま、ぴたり。";
    case "kitten": return "てつこが伸びる。こまねも遅れて、反対の前足をぐーっと伸ばした。";
    case "double_apple": return props.includes("cushion") ? "ダブアポが座布団を右、左。てつこに真ん中を空けた。" : "ダブアポは前足をそろえ、てつこのぶんだけ隣にずれた。";
    case "grape": return "グレープがしっぽを鼻にかぶせた。てつこが鳴くと、片耳だけぴくり。";
  }
  return null;
}

// 同じ日・同じ配置の入り直しでは同じ抽選。置き餌は翌日の抽選だけを後押しする。
export function openVisitorYard(session) {
  if (!knowsVisitors(session)) return null;
  const yard = session.yard;
  const fed = yard.record.foodDay === session.day;
  const hasProp = Object.values(session.props).some(Boolean);
  const roll = yard.random();
  if (yard.record.foodDay !== null && yard.record.foodDay <= session.day) {
    yard.tracks = true;
    yard.record.foodDay = null;
  }
  if (roll >= (fed ? .78 : .24) + (hasProp ? .1 : 0))
    return yard.tracks ? "小皿のそばに、小さな足あとが残っている。" : null;
  const cat = pickGuest(session);
  if (!cat) return null;
  return visit(session, cat, fed ? cat.name + "が小皿のそばで顔を洗っている。" : cat.name + "が先に来て、てつこを待っていた。");
}

// 機嫌が満ちた時、最初の三毛だけは必ず返事をする。顔なじみが増えれば集会になる。
export function callVisitors(session) {
  if (session.stage < 3) return null;
  const yard = session.yard;
  if (!knowsVisitors(session)) {
    arrive(session, VISITORS[0]);
    return "てつこが塀に向かって鳴くと、三毛が顔を出した。鼻先で、ちょん。";
  }
  const regulars = VISITORS.filter(cat => regularVisitor(yard.record.visits[cat.id]));
  if (regulars.length >= 2) {
    yard.guests = [];
    const start = Math.floor(yard.random() * regulars.length);
    for (let i = 0; i < Math.min(regulars.length, 3); i++) arrive(session, regulars[(start + i) % regulars.length]);
    yard.gathering = true;
    return "てつこがひと声鳴くと、いつもの猫たちが輪になって腰を下ろした。";
  }
  if (yard.guests.length >= 2) return "てつこが鳴くと、隣の二匹も返事をした。";
  const cat = pickGuest(session);
  return visit(session, cat, cat && ("てつこの声に、" + cat.name + "がしっぽを立ててやってきた。"));
}

export function visitorTick(session) {
  if (!knowsVisitors(session)) return null;
  const yard = session.yard;
  yard.tick++;
  const leaving = yard.guests.find(guest => guest.until <= yard.tick);
  if (leaving) {
    yard.guests = yard.guests.filter(guest => guest !== leaving);
    yard.gathering = false;
    return visitorById(leaving.id).name + "はひと伸びして、路地へ帰っていった。";
  }
  if (yard.guests.length >= 2) return null;
  const lure = yard.lure;
  yard.lure = null;
  if (!lure && (yard.tick % 3 !== 0 || yard.random() >= .32)) return null;
  const cat = pickGuest(session, lure);
  if (!cat) return null;
  const greeting = {
    calico: "三毛のトントンが前足で、とん、とん。足場を確かめている。",
    tuxedo: "ハチワレのパスが飛び出し、てつこの前で片足を構えた。",
    black: "いつの間にか黒猫が一匹。ぬきあしは、てつこの影にすっと座った。",
    kitten: "こまねはてつこの隣で、同じ向きにちょこんと座った。",
    double_apple: "赤と緑のぶち猫、ダブアポが前足をそろえて座った。",
    grape: "ぶどう色のグレープが丸くなった。薄紫の足先が少しだけのぞいている。",
  };
  return visit(session, cat, greeting[cat.id]);
}

export function leaveVisitorFood(session) {
  if (knowsVisitors(session)) session.yard.record.foodDay = session.day + 1;
}

export function takeGatheringPhoto(session) {
  const yard = session.yard;
  if (!yard.gathering || yard.guests.length < 2) return false;
  yard.record.photo = { day: session.day, night: session.night, cats: yard.guests.map(guest => guest.id) };
  return true;
}
