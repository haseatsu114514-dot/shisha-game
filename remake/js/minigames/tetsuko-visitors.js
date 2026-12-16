import { catMeal, orderCatItem, readVisitorFood, setVisitorFood } from "./tetsuko-shop.js";
import { hasMetCharacter } from "../core/title-art-unlock.js";

// 裏口に通う猫。記録には会った日数を残し、滞在中の猫や待ち時間は持ち越さない。
export const VISITORS = Object.freeze([
  { id: "calico", calls: [0, 2], pitch: 1.02, comment: "足場を二度たたいて、それでいいのか。俺も隣を二度たたいてみた。", name: "トントン", coat: "三毛", likes: ["box", "cushion"], memo: "箱の縁を必ず二度たたく。どうやら検品しているらしい。", hint: "段ボール箱の縁に、小さな爪あとがふたつ。" },
  { id: "tuxedo", calls: [1, 2], pitch: 1.1, comment: "俺の方へは返さないんだな。てつこと二匹で、ちゃんと試合になってる。", name: "パス", coat: "ハチワレ", likes: ["ball"], memo: "放った球は必ずてつこの足元へ。返ってくるまで片足を上げて待つ。", hint: "床にボールを置いて、少し待ってみよう。" },
  { id: "black", calls: [3, 0], pitch: 0.76, comment: "さっきまであんなに遠くにいたのに。俺がよそ見するの、待ってたな。", name: "ぬきあし", coat: "黒猫", likes: ["scratcher", "bed"], memo: "目が合うと固まる。よそを向くと、いつの間にか隣にいる。", hint: "爪とぎを置いて、静かにしていると……。" },
  { id: "kitten", calls: [2, 0], pitch: 1.35, comment: "てつこは右手、こっちは左手。向かい合って練習したのかな。", name: "こまね", coat: "サバトラ", likes: ["tunnel", "ball"], memo: "てつこのまねが日課。伸びる前足は、いつも左右が逆。", hint: "いつもの子が、誰かを連れてくるかも。" },
  { id: "white", calls: [2, 3], pitch: 1.24, comment: "顔を洗ってる途中で片目だけこっちを見る。見てませんよ、どうぞごゆっくり。", name: "しらたま", coat: "白猫", likes: ["cushion", "bed"], memo: "顔を洗うたびに、白い前足の向こうからこちらを見る。",
    greeting: "白猫のしらたまが丸い前足をそろえて座った。", trick: "しらたまが丸い前足で、耳からほっぺへすうっと顔を洗った。", hint: "やわらかい寝床に、白い毛が一本。" },
  { id: "mackerel", calls: [4, 0], pitch: 0.81, comment: "半分だけ転がって、そのまま寝た。そこがいちばん気持ちいいのか。", name: "ごろん", coat: "キジトラ", likes: ["tunnel", "scratcher"], memo: "ひと回りするつもりが、仰向けになるとそのまま寝てしまう。",
    greeting: "キジトラのごろんが足を伸ばして、のんびり寝そべった。", trick: "ごろんが背中でころんと転がった。お腹を出したところで、もう満足そうだ。", hint: "爪とぎの横が、猫一匹ぶん空いている。" },
  { id: "double_apple", calls: [1, 3], pitch: 0.82, observation: "赤い頬と緑のしっぽ。りんごをふたつ並べてみたくなるな。", comment: "赤いほっぺと緑のしっぽ。ずいぶん行儀よく俺の手を見てる。", name: "ダブアポ", friend: "adam", coat: "赤りんごと青りんごのぶち", likes: ["ball", "cushion"],
    mashiro: "ダブアポ、今日は赤いほっぺがよく見えるねぇ", mukai: "うちはシーシャ屋だ。変わった猫が来てもおかしくないさ",
    memo: "好物はりんご。座布団を右、左とふみふみして、てつこに真ん中を空ける。",
    hint: "丸いものを追いかけたあと、座布団でひと息つくのが好きらしい。" },
  { id: "cardamom", calls: [4, 1], pitch: 0.73, observation: "目の周りの四角い模様、ひげまで揃ってる。なんだか背筋が伸びた。", comment: "その眉とひげでじっと見られると、スミさんのカウンターに座った時みたいに背筋が伸びるな。", name: "ダモン", friend: "sumi", coat: "炭色の頭、四角い目のふち、黒いあごひげ", likes: ["box", "bed"],
    memo: "小皿をてつこの前に押しやる。自分は空いた箱でひと休み。", trick: "ダモンが前足で小皿を押した。てつこが食べ始めると、ようやく座った。",
    greeting: "炭色の丸い頭、目を四角く囲む黒い毛、あごには立派な黒ひげ。ダモンが小皿の前に座った。", hint: "寝床の近くに、大きな足あとがある。" },
  { id: "vanilla", calls: [0, 1], pitch: 1.08, observation: "同じ皿を反対側から嗅ぎ直した。二回目で何が分かったんだろう。", comment: "一回嗅いで、向きを変えてもう一回。なるなら、二回目に何が分かったか教えてくれそうだ。", name: "バニーラ", friend: "naru", coat: "銀の額、黒い背に白い肩", likes: ["ball", "scratcher"],
    memo: "小皿を二度嗅ぐ。一度目と二度目で、かならず鼻を入れる向きが違う。", trick: "バニーラが小皿をひと嗅ぎ。反対側に回って、もう一度たしかめた。",
    greeting: "黒い背の猫が小皿に鼻を寄せた。銀色の額に、白い肩。バニーラだ。", hint: "ボールが止まったあとも、誰かが床を嗅いでいる。" },
  { id: "mint", calls: [2, 1], pitch: 1.2, observation: "俺と目が合うまで、しっぽを上げて待ってたよな。", comment: "俺が見てるのを確かめてから振り向いたよな。みんとも、それやる。", name: "ハッカ", friend: "minto", coat: "つやのある黒に、鮮やかなミント色の胸としっぽ", likes: ["ball", "tunnel"],
    memo: "目が合うと、緑のしっぽをぴんと立てて振り返る。見ているともう一度やる。", trick: "ハッカが緑のしっぽを立てて振り向いた。目が合うと、もう一度くるり。",
    greeting: "真っ黒な猫がくるりと振り向き、ミント色のしっぽを立てた。", hint: "転がるものを見ると、つい追い越してしまうらしい。" },
  { id: "blueberry", calls: [4, 3], pitch: 0.72, observation: "片目しか開けてないのに、てつこが来たのはちゃんと分かってる。", comment: "寝てると思ったのに、てつこの分だけ場所を空けた。凛想さんも、こういうの黙ってやるんだよな。", name: "ベリー", friend: "rio", coat: "濃紺の背に青紫の胸、半分閉じた青灰色の目", likes: ["bed", "cushion"],
    memo: "こちらを見る時もまぶたは半分。てつこが来た時だけ、しっぽで隣を空ける。", trick: "ベリーが片目だけ開けた。しっぽが少しずれて、てつこの場所ができた。",
    greeting: "濃紺の猫が寝そべっている。目が合うと、青紫のしっぽだけ動いた。", hint: "やわらかい寝床の隅に、長い毛が一本。" },
  { id: "lavender", calls: [0, 3], pitch: 1.12, observation: "箱の角が浮いてた。俺より先に気づいて、前足で押さえてくれた。", comment: "浮いてた箱の角、俺は気づかなかったよ。そこだけそっと直すの、つむぎちゃんみたいだ。", name: "パープル", friend: "tsumugi", coat: "白い顔に紫の片ぶち、紫と白の毛並みに花びらの斑", likes: ["box", "scratcher"],
    memo: "箱の角が少し浮いていると、前足でそっと押さえる。きちんと収まるまで離さない。", trick: "パープルが浮いた箱の角を押さえている。手を離して、もう一度ながめた。",
    greeting: "白い鼻先が箱からのぞいた。紫の背に、白い花びらみたいなぶちがある。", hint: "ちょっと歪んだ箱を、じっと見ている子がいる。" },
  { id: "peach", calls: [3, 2], pitch: 1.07, observation: "まだ呼んでないのに振り向いた。俺の息、聞こえたのかな。", comment: "呼ぼうと息を吸っただけで振り向いた。ひよりさんにも、こういうとこはかなわない。", name: "ネロ", friend: "hiyori", coat: "桃色と白の短毛、鼻の横の点と高く跳ねた赤茶のしっぽ", likes: ["cushion", "ball"],
    memo: "戸口で振り向いて、赤茶のしっぽを高く上げる。呼ぶ前にこちらに気づいている。", trick: "ネロがふいに振り向いた。こちらが手を振ると、しっぽの先が一度だけ弾んだ。",
    greeting: "桃色の背をしたネロが、しっぽを高く上げて戸口から振り向いた。", hint: "座布団の端に、桃色の短い毛がついている。" },
  { id: "spring", calls: [2, 1], pitch: 1.3, observation: "青い耳が引っ込んだと思ったら、下から白い前足が出てきた。そっちか！", comment: "青い耳が引っ込んだと思ったら、下から白い前足！　サメちゃん、そっちから来たか。", name: "ジョーズ", friend: "samechan", coat: "墨色の額に青いひと筋、波のような白い頬", likes: ["tunnel", "box"],
    memo: "白い前足で物陰からちょいちょい。驚いてみせると、ちいさな牙をのぞかせる。", trick: "青い額がさっと引っ込んだ。油断した指に、白い前足が下からちょいっ。",
    greeting: "白い前足が戸口からちょいちょい。青い猫が牙をのぞかせた。", hint: "くぐり抜けた先で待ち伏せするのが好きらしい。" },
  { id: "tonari", calls: [1, 0], pitch: 0.95, comment: "俺が首をかしげると、こいつも同じ方にかしげる。……俺って、こんな顔してる？", name: "俺にそっくりな猫", afterGathering: true, coat: "黒い額に銀のひとすじ、こげ茶の目", likes: ["box", "cushion"],
    memo: "遅れて来た子に席を譲る。隣で見ているはじめと、同じ方に首をかしげる。", trick: "俺にそっくりな猫に首をかしげると、向こうも同じ方へ。てつこが間に割り込んで、二人を見比べた。",
    greeting: "黒い猫が一歩つめて、てつこにいい席を譲った。額に銀色の細い模様がある。", hint: "集会の輪がほどけたあと、もうひとつ足音がする。" },
]);
export const visitorById = id => VISITORS.find(cat => cat.id === id);
export function visitorComment(cat, yard) {
  if (cat.friend && !yard.familiar.has(cat.friend)) return cat.observation;
  const record = yard.record;
  return cat.id === "double_apple" && record.appleDay ? "りんごをひとかじりして、満足そうに目を細めた。……なんか、アダムさんみたいだな。" : cat.comment;
}
export const regularVisitor = count => count >= 2;

export function readVisitors(raw) {
  const visits = {};
  for (const { id } of VISITORS) {
    const n = raw?.visits?.[id];
    if (Number.isSafeInteger(n) && n > 0) visits[id] = n;
  }
  const shot = raw?.photo;
  const cats = [...new Set(Array.isArray(shot?.cats) ? shot.cats : [])].filter(id => typeof id === "string" && Object.hasOwn(visits, id));
  const extras = {};
  if (raw?.gathered === true || cats.length >= 2 && shot?.day > 0) extras.gathered = true;
  const told = VISITORS.filter(cat => cat.friend && visits[cat.id] && Array.isArray(raw?.told) && raw.told.includes(cat.id)).map(cat => cat.id);
  if (told.length) extras.told = told;
  return { visits, ...extras, ...readVisitorFood(raw),
    appleDay: visits.double_apple && Number.isSafeInteger(raw?.appleDay) && raw.appleDay > 0 ? raw.appleDay : null,
    photo: cats.length >= 2 && Number.isSafeInteger(shot?.day) && shot.day > 0
      ? { day: shot.day, night: shot.night === true, cats } : null };
}

/** MENU は一匹でも会ったか、初めてごはんを買った時から開ける。未訪問の似顔猫は伏せる。 */
export function visitorBookEntry(value) {
  const record = readVisitors(value?.flags?._tetsuko_time?.visitors);
  const first = Object.keys(record.visits)[0];
  if (!first && !record.meal) return null;
  return { record, selected: first || "calico" };
}

export const VISITOR_UNLOCK_STAGE = 1;
export const BASE_ARRIVAL = .24;
export const PROP_ARRIVAL_BONUS = .1;
export const BOND_ARRIVAL_STEP = .04;
export const MAX_ARRIVAL = .98;

// 抽選・来客の札・図鑑は同じレア枠を見る。
export const isRareVisitor = cat => !!(cat?.friend || cat?.afterGathering);
export const rareGuest = guests => guests.find(guest => isRareVisitor(visitorById(guest.id)));

export function visitorYard(record, random, value) {
  const familiar = new Set(VISITORS.filter(cat => cat.friend && hasMetCharacter(value, cat.friend)).map(cat => cat.friend));
  return { record, random, familiar, seen: new Set(), guests: [], tick: 0, lure: null, gathering: false, tracks: false,
    firstVisitor: false, firstLookalike: null, mealGuest: null, servedMeal: null };
}
export const canMeetVisitors = session => session.stage >= VISITOR_UNLOCK_STAGE || !!session.yard.servedMeal;
export const knowsVisitors = session => canMeetVisitors(session) && !!session.yard.record.visits.calico;

/**
 * 通常の入口抽選の来客率（0〜MAX_ARRIVAL）。買い置きの日は似顔猫が必ず来る。
 * なかよしの段（肉球0〜5）1段ごとに基礎率 +4 ポイント（最大 +20）。
 * 置き餌ありの日は、餌の来客率と独立軸として残る不来訪分へ掛け、最後に小物の +10 ポイントを足す。
 * 似顔猫率（meal.rare）には干渉しない。
 */
export function visitorArrivalRate(session, meal = null) {
  if (meal?.price) return 1;
  const level = Math.max(0, Math.min(5, Math.floor(Number(session.bondLevel) || 0)));
  const bondBonus = level * BOND_ARRIVAL_STEP;
  const propBonus = Object.values(session.props || {}).some(Boolean) ? PROP_ARRIVAL_BONUS : 0;
  const base = meal ? meal.arrival + (1 - meal.arrival) * bondBonus : BASE_ARRIVAL + bondBonus;
  return Math.min(MAX_ARRIVAL, base + propBonus);
}

function welcomeFirstVisitor(session, viaCall = false) {
  session.yard.firstVisitor = true;
  arrive(session, VISITORS[0]);
  return viaCall
    ? "てつこが塀に向かって鳴くと、三毛が顔を出した。鼻先で、ちょん。"
    : "塀の上から三毛が顔を出した。てつこと鼻先で、ちょん。";
}

/** その日のひとかけ。初めて好物を知った時だけ、はじめがアダムを思い出す。 */
export function offerVisitorApple(session) {
  const { record, guests } = session.yard;
  if (record.appleDay === session.day || !guests.some(cat => cat.id === "double_apple")) return null;
  const first = record.appleDay === null;
  record.appleDay = session.day;
  return {
    text: "りんごをひとかけ差し出すと、ダブアポは目を細めて、しゃくっとかじった。",
    thought: first ? session.yard.familiar.has("adam") ? "……なんか、アダムさんみたいだな" : "りんごをかじる時、先に目を閉じるんだな" : null,
  };
}

function arrive(session, cat) {
  const yard = session.yard;
  if (!yard.seen.has(cat.id)) {
    if (isRareVisitor(cat) && !yard.record.visits[cat.id]) yard.firstLookalike = cat;
    yard.record.visits[cat.id] = (yard.record.visits[cat.id] || 0) + 1;
    yard.seen.add(cat.id);
  }
  if (!yard.guests.some(guest => guest.id === cat.id))
    yard.guests.push({ id: cat.id, until: yard.tick + 5 + Math.floor(yard.random() * 3) });
}

function pickGuest(session, prop = null, rareRate = catMeal("usual").rare) {
  const { record, guests, random } = session.yard;
  const props = Object.values(session.props);
  const away = VISITORS.filter(cat => (cat.id !== "kitten" || record.visits.kitten) &&
    (!cat.afterGathering || record.gathered) && !guests.some(guest => guest.id === cat.id));
  const rare = away.filter(isRareVisitor);
  const ordinary = away.filter(cat => !isRareVisitor(cat) && (!prop || cat.likes.includes(prop)));
  // 似顔猫だけがレア枠。好きな遊具は、枠が当たったあとに誰が来るかの重みに使う。
  const pool = random() >= 1 - rareRate && rare.length ? rare : ordinary;
  return weightedGuest(pool, props, prop, record, random);
}

function weightedGuest(pool, props, prop, record, random) {
  const weights = pool.map(cat => 1 + (cat.likes.includes(prop) ? 3 : 0) + 2 * cat.likes.filter(id => props.includes(id)).length +
    (regularVisitor(record.visits[cat.id]) ? 1 : 0));
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  return pool.find((cat, index) => (roll -= weights[index]) < 0);
}

// 八人に似た猫をひと巡りする。会った回数が同じなら、はじめが面識のある相手を先に。
function mealVisitor(session) {
  const { record, familiar, random } = session.yard;
  const friends = VISITORS.filter(cat => cat.friend);
  const count = cat => record.visits[cat.id] || 0;
  const fewest = Math.min(...friends.map(count));
  const next = friends.filter(cat => count(cat) === fewest);
  const known = next.filter(cat => familiar.has(cat.friend));
  return weightedGuest(known.length ? known : next, Object.values(session.props), null, record, random);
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
  }
  return visitorById(id)?.trick || null;
}

// 同じ日・同じ配置の入り直しでは同じ抽選。買い置きは日付が進んだ後、次にのぞいた時に一食だけ。
export function openVisitorYard(session) {
  const yard = session.yard;
  if (yard.servedMeal) return null;
  const fed = yard.record.foodDay === session.day;
  const meal = fed ? catMeal("usual") : null;
  if (yard.record.foodDay !== null && yard.record.foodDay <= session.day) {
    yard.tracks = true;
    yard.servedMeal = yard.record.meal || "usual";
    const stock = catMeal(yard.servedMeal);
    const left = (yard.record.servings ?? 1) - 1;
    setVisitorFood(yard.record, session.day + 1, left > 0 ? stock : null, left);
    if (stock.price) {
      const cat = mealVisitor(session);
      yard.mealGuest = cat.id;
      arrive(session, cat);
      if (!knowsVisitors(session)) {
        welcomeFirstVisitor(session);
        return cat.name + "が小皿のそばで顔を洗っている。隣に三毛も顔を出した。";
      }
      return cat.name + "が小皿のそばで顔を洗っている。てつこも隣に腰を下ろした。";
    }
    if (!knowsVisitors(session)) return welcomeFirstVisitor(session);
  }
  if (!knowsVisitors(session)) return null;
  if (yard.random() >= visitorArrivalRate(session, meal))
    return yard.tracks ? "小皿のそばに、小さな足あとが残っている。" : null;
  const cat = pickGuest(session, null, meal?.rare);
  if (!cat) return null;
  return visit(session, cat, fed ? cat.name + "が小皿のそばで顔を洗っている。" : cat.name + "が先に来て、てつこを待っていた。");
}

// 機嫌が満ちた時、まだ会っていなければ最初の三毛が返事をする。顔なじみが増えれば集会になる。
export function callVisitors(session) {
  if (!canMeetVisitors(session)) return null;
  const yard = session.yard;
  if (!knowsVisitors(session)) return welcomeFirstVisitor(session, true);
  const regulars = VISITORS.filter(cat => !isRareVisitor(cat) && regularVisitor(yard.record.visits[cat.id]));
  if (regulars.length && yard.random() >= 23 / 24) {
    const rareRegulars = VISITORS.filter(cat => isRareVisitor(cat) && (!cat.afterGathering || yard.record.gathered) && regularVisitor(yard.record.visits[cat.id]));
    if (rareRegulars.length) regulars.push(rareRegulars[Math.floor(yard.random() * rareRegulars.length)]);
  }
  if (regulars.length >= 2) {
    // 買い置きに来た子は帰るまで一緒。猫集会でも姿を消さず、一緒に写真に入れる。
    yard.guests = yard.guests.filter(guest => guest.id === yard.mealGuest);
    const start = Math.floor(yard.random() * regulars.length);
    for (let i = 0; i < regulars.length && yard.guests.length < 3; i++) arrive(session, regulars[(start + i) % regulars.length]);
    yard.gathering = true;
    yard.record.gathered = true;
    return "てつこがひと声鳴くと、いつもの猫たちが輪になって腰を下ろした。";
  }
  if (yard.guests.length >= 2) return "てつこが鳴くと、隣の二匹も返事をした。";
  const cat = pickGuest(session);
  return visit(session, cat, cat && ("てつこの声に、" + cat.name + "がしっぽを立ててやってきた。"));
}

export function visitorTick(session) {
  if (!canMeetVisitors(session)) return null;
  const yard = session.yard;
  yard.tick++;
  if (!knowsVisitors(session)) {
    const lure = yard.lure;
    yard.lure = null;
    if (!lure && (!session.meaningful || yard.tick % 3 !== 0)) return null;
    return welcomeFirstVisitor(session, false);
  }
  const leaving = yard.guests.find(guest => guest.id !== yard.mealGuest && guest.until <= yard.tick);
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
  };
  return visit(session, cat, greeting[cat.id] || cat.greeting);
}

export function leaveVisitorFood(session, id = "usual") {
  const meal = catMeal(id);
  if (!meal || session.yard.record.foodDay !== null) return false;
  if (meal.price && !orderCatItem(session.wallet, id)) return false;
  setVisitorFood(session.yard.record, session.day + 1, meal);
  return true;
}

export function takeGatheringPhoto(session) {
  const yard = session.yard;
  if (!yard.gathering || yard.guests.length < 2) return false;
  yard.record.photo = { day: session.day, night: session.night, cats: yard.guests.map(guest => guest.id) };
  return true;
}
