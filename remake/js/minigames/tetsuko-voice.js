export const TETSUKO_VOICE_LEVEL = 3;

// なかよしの肉球（bondLevel。1段＝20）で、聞こえる心の声が増える。
// 3つで解禁、4つと5つで言い回しを足す。同じ場面でも、その日とやりとりの回数で一つ選ぶ。
// てつこは男の子。心の声の一人称は「俺」。生意気でマイペース、たまに甘える。
// お魚・焼きかつお・まぐろ（来客のレア寄りの置き餌）だけ仕掛けて、てつこにはおやつを出さなかったときだけ、少し妬む。
const RARE_BAIT = new Set(["fish", "bonito", "tuna"]);

function pack(slot, groups) {
  const list = [];
  for (const [at, texts] of groups) for (const text of texts) list.push(Object.freeze({ slot, at, text }));
  return Object.freeze(list);
}

const GREETING = {
  calm: pack("greet:calm", [
    [3, ["来た。隣、あけといた", "遅いぞ。席は、あけてある", "まあ、入れ。今日は機嫌がいい"]],
    [4, ["そこ座れ。急がなくていい", "来たのか。……別に、待ってない", "今日も、この席だ"]],
    [5, ["おかえり、くらい言ってやる", "きみの足音、もう覚えた"]],
  ]),
  sleepy: pack("greet:sleepy", [
    [3, ["来たのは知ってる。目を開けるのは、あとで", "今は寝る。起こすな", "起きたら相手してやる"]],
    [4, ["膝、貸せよ。寝るから", "……うるさい。でも、いていい"]],
    [5, ["きみの体温で寝る。動かないで", "隣で寝ていい。狭いけど", "枕は、きみの膝でいい"]],
  ]),
  playful: pack("greet:playful", [
    [3, ["今日は先に捕まえるからな", "逃げるなよ。今日は本気だ", "先に動いたほうが、勝ちだろ", "逃げる暇は、やらない"]],
    [4, ["そのひょろひょろ、こっちへ回せ", "三回は付き合う。そのあと寝る"]],
    [5, ["勝たせてやる。たまに、な", "捕まえたら、離さないから"]],
  ]),
  clingy: pack("greet:clingy", [
    [3, ["違う。そっちじゃなく、こっちに座れ", "遠い。もっと、こっち", "席、指定しただろ"]],
    [4, ["今日は甘える。文句あるか", "手を出せ。自分からは言わない"]],
    [5, ["……好きにしていい。今日だけ", "離れるな。命令だ", "今日の指定席は、膝だ"]],
  ]),
  grumpy: pack("greet:grumpy", [
    [3, ["遅かった。……まあ、来たからいい", "機嫌は悪い。それでも来い", "触るな。見るだけなら、いい"]],
    [4, ["ふん。おやつなら、考える", "そっぽを向いてる間に、隣へ座れ", "文句は、おやつで消せ"]],
    [5, ["怒ってるフリだ。見抜け", "……許す。遅いけど"]],
  ]),
};

const CARE = {
  pet: pack("care:pet", [
    [3, ["そこ。手を止めるのは、まだ", "下手だな。もう一回", "そこは合格。調子に乗るな"]],
    [4, ["いい手してる。認めてやる", "止めたら、無視する"]],
    [5, ["……きみの手、悪くない", "もっと。ほら、ボスの命令だ", "その手、合格にしてやる"]],
  ]),
  brush: pack("care:brush", [
    [3, ["背中のつづき、まだだろ", "途中でやめるな", "その速さだ。覚えとけ", "肩のとこ、もう一度"]],
    [4, ["うっとりは、してない", "もう一周。それから寝る"]],
    [5, ["……声が出た。聞かなかったことにしろ", "背中、きみに任せた"]],
  ]),
  treat: pack("care:treat", [
    [3, ["この匂い。待ってた", "遅い。でも、合格だ", "一口でいい。……嘘。全部"]],
    [4, ["この匂いなら、文句はない", "味見は済んだ。おかわりはなし", "俺の分を、先に出せ"]],
    [5, ["うまくて、ちょっと怒れない", "うまい。……礼は、喉で鳴らす"]],
  ]),
  catch: pack("care:catch", [
    [3, ["捕まえた。しばらく、俺のだ", "遅い。獲物は、俺のだ", "離すな。まだ遊んでる"]],
    [4, ["勝った。今日のボスは、俺", "この棒は、没収だ"]],
    [5, ["捕まえた相手は、逃がさない", "……きみの指、あったかい", "獲物は、離さない主義だ"]],
  ]),
  miss: pack("care:miss", [
    [3, ["今のは、見送ってやった", "わざとだ。本気、出すな", "空振りは、おまけだ"]],
    [4, ["次は取る。今は、気分じゃない", "見送ってやった。感謝しろ"]],
    [5, ["外したんじゃない。きみを見てた", "……次、当ててみろ"]],
  ]),
  watch: pack("care:watch", [
    [3, ["見てていい。俺は寝る", "何もしないのが、いちばんうまい", "見守るなら、静かにしろ"]],
    [4, ["視線、重い。……悪くない", "そこにいろ。それだけでいい"]],
    [5, ["きみが見てると、よく眠れる", "帰らないで、とは言わない", "見てるなら、黙ってろ"]],
  ]),
  leave: pack("care:leave", [
    [3, ["そこまで送る。その先は、自分で帰れ", "送るのは、ここまでだ", "明日も顔を見せろ"]],
    [4, ["戸の前までが、俺の縄張り", "振り返るな。照れる", "戸の前までが、俺の仕事だ"]],
    [5, ["……また来い。待ってる、かも", "行ってこい。席は、あけとく"]],
  ]),
};

const WISH = {
  pet: pack("wish:pet", [
    [3, ["手、あいてるか。ここ、なでろ", "手があいてるなら、使え", "ここ、なでろ。頼んでるんじゃない"]],
    [4, ["ほら、その手のひらを貸せ", "自分から言うのは、今日だけ", "今日はどこだと思う？"]],
    [5, ["……なでろ。はい、言った", "きみの手がいい。他は、だめ"]],
  ]),
  play: pack("wish:play", [
    [3, ["そこのひょろひょろ、動かせ", "その棒、持て。遊ぶぞ", "動かない獲物は、無視する"]],
    [4, ["三回振る。それから捕まえる", "手を抜くな。見てるぞ"]],
    [5, ["一緒に遊ぶの、嫌いじゃない", "先に疲れても、知らない", "もう一振り。命令だ"]],
  ]),
  brush: pack("wish:brush", [
    [3, ["あのブラシ。もう知ってるだろ", "ブラシ、持ってこい", "毛づくろい、手伝え"]],
    [4, ["背中から。順番、守れ", "気持ちいい顔は、してない"]],
    [5, ["あのブラシ、きみのだと覚えた", "……丁寧に。急がなくていい"]],
  ]),
  treat: pack("wish:treat", [
    [3, ["おやつの音がした気がする", "袋の音、聞こえたぞ", "今日の分、まだだろ"]],
    [4, ["客より先に、俺の小皿", "匂わせて、出さないのは、ずるい"]],
    [5, ["一口じゃ、足りないだろ", "きみの手からが、うまい", "袋の音、俺は聞き逃さない"]],
  ]),
  watch: pack("wish:watch", [
    [3, ["何もするな。隣にいろ", "動かなくていい。そこにいろ", "沈黙が、いちばん楽だ"]],
    [4, ["話しかけなくていい。隣でいい", "忙しいなら、帰れ。……嘘"]],
    [5, ["ただ、いろ。それが望みだ", "きみの気配で、じゅうぶん"]],
  ]),
  decor: pack("wish:decor", [
    [3, ["あそこに、なにか置け", "ここ、空いてるぞ", "俺の分、まだ出してないだろ"]],
    [4, ["置いたら、俺が一番乗りだ", "俺の縄張り、整えろ"]],
    [5, ["きみの選んだ物なら、使う", "……きみの分も、場所を空けとく"]],
  ]),
};

const LONELY = pack("lonely", [
  [3, ["……今日は、誰も来ないな", "隣、あけといたのに"]],
  [4, ["俺が呼んだら、返事くらいしろよ"]],
  [5, ["……みんなが来るまで、ここにいろ"]],
]);

const PLAY = pack("play", [
  [3, ["遅い。もっと振れ", "その先から、目を離すな"]],
  [4, ["止まったら、そこを狙う", "下手でも、見てやる"]],
  [5, ["この遊び、悪くない", "……当たれ。俺が取る"]],
]);

const SHY = pack("shy", [
  [3, ["レンズは、まだ早い", "撮るなら、先に機嫌を取れ"]],
  [4, ["こっちを見るな。横顔だけだ", "そんな顔で、向けんな"]],
  [5, ["……一枚もだめだ。調子に乗るな", "いい顔は、今だけだ"]],
]);

const SULK = pack("sulk", [
  [3, ["今は触るな。隣にいるのは、いい", "今は触るな。見てる分には、許す", "しつこい。少し、離れろ"]],
  [4, ["機嫌は、自分で直す", "黙って、隣にいろ"]],
  [5, ["手は止めろ。そこにいるのは、いい", "……あとで、なでるのは許す", "怒ってない。……ちょっとだけだ"]],
]);

const LAP = pack("lap", [
  [3, ["あったかい。きみ、しばらく動くな", "降りない。この膝は、俺の", "動くな。今、いいところだ"]],
  [4, ["重いのは、俺だ。我慢しろ", "この席、気に入った", "この膝、貸切だ"]],
  [5, ["きみの膝が、いちばんいい", "……このまま、夕方まで"]],
]);

// 同じ道具でも、目の前のしぐさに合わせる。じゃらしの途中はまだ手番が進まない。
const DETAIL = {
  head: pack("sweet:head", [
    [3, ["そう。耳と耳の間だ", "そのまま頭に手を置いとけ"]],
    [4, ["頭、ちょうど手のひらに収まるだろ"]],
    [5, ["……俺から頭を寄せたのは、内緒だ"]],
  ]),
  chin: pack("sweet:chin", [
    [3, ["そこだ。あごの下", "あご、もうちょい上げるか？"]],
    [4, ["喉が鳴るのは、指のせいだぞ"]],
    [5, ["あごを預けるのは、きみだけだ"]],
  ]),
  back: pack("sweet:back", [
    [3, ["背中、そこだけ届かないんだ", "そこだ。背中の真ん中"]],
    [4, ["もうひと往復、頼めるか"]],
    [5, ["……きみの手、背中でもわかる"]],
  ]),
  rub: pack("rub", [
    [3, ["これで、きみに俺の匂いがついた", "じっとしてろ。今度は俺の番だ"]],
    [4, ["よし。よその猫にもわかるな"]],
    [5, ["きみの匂いも、ちょっともらう"]],
  ]),
  brushPaw: pack("brush:paw", [
    [3, ["待て。その手、どこに行く", "おしまいの合図は俺が出す"]],
    [4, ["前足で押さえとけば、帰れないだろ"]],
    [5, ["……ブラシは置いていい。手は残せ"]],
  ]),
  stalk: pack("play:stalk", [
    [3, ["……まだだ", "こっちに来るぞ"]],
    [4, ["ひげに触れたら、いく"]],
    [5, ["きみの手首で、次がわかる"]],
  ]),
  paw: pack("play:paw", [
    [3, ["今、かすったぞ", "あと爪ひとつ分だ"]],
    [4, ["もう届く。逃がすもんか"]],
    [5, ["そのまま……動くなよ"]],
  ]),
  thaw: pack("thaw", [
    [3, ["……手、出してみろ", "さっきのは、もういい"]],
    [4, ["まだいたのか。……そっか"]],
    [5, ["待っててくれたんだな"]],
  ]),
  box_peek: pack("prop:box_peek", [
    [3, ["見えてるのか？", "俺が出るまで、そこにいろ"]],
    [4, ["ここからなら、きみがよく見える"]],
    [5, ["隣にもうひと箱、要るか？"]],
  ]),
  ball_watch: pack("prop:ball_watch", [
    [3, ["……そっちに行ったぞ", "戻ってこないな、あれ"]],
    [4, ["次はきみが走る番だ"]],
    [5, ["拾いに行くきみも、わりと好きだ"]],
  ]),
  tunnel: pack("prop:tunnel", [
    [3, ["よし、隠れた", "これで見つかるわけがない"]],
    [4, ["……しっぽ？　誰の？"]],
    [5, ["今だけ、見つけられないふりをしろ"]],
  ]),
  cage_press: pack("prop:cage_press", [
    [3, ["ほっぺ、ここがちょうどいい", "なんで笑ってる"]],
    [4, ["顔の半分は毛だぞ。毛だ"]],
    [5, ["……もう一回やったら、また笑うか？"]],
  ]),
};

// 来客向けのいい餌だけがあって、てつこのおやつが無い。入った時と、帰り際。
const JEALOUS_IN = pack("jealous:in", [
  [3, ["あっちの皿ばかり、いい匂い", "客に出すなら、こっちが先だろ", "別に、妬いてない"]],
  [4, ["豪華なのは、客の分だけか", "昨日、俺のおやつはなかった"]],
  [5, ["客は大事にしろ。俺も、な", "先にこっちを見ろ。皿は、あと", "俺の小皿は、どこだ"]],
]);
const JEALOUS_OUT = pack("jealous:out", [
  [3, ["明日の客の分、先か", "そっちの皿だけ、いい匂い", "置くなら、俺の分もだろ", "俺抜きで、いい気になるな"]],
  [4, ["客用は豪華で、俺は後回し", "俺の小皿、忘れんな"]],
  [5, ["ふん。いいけど、少し悔しい", "明日も来るなら、こっちが先"]],
]);

// 手帳で探しているしぐさを、てつこからもそれとなく教える。
const DECOR_WISH = {
  box: pack("wish:box", [
    [3, ["四角くて、俺がちょうど入るやつ", "空っぽの箱、店にあるだろ"]],
    [4, ["箱のふたは閉じるなよ"]],
    [5, ["あの箱から、きみを驚かすんだ"]],
  ]),
  ball: pack("wish:ball", [
    [3, ["転がるやつ、持ってるだろ", "丸いやつだ。ひとつでいい"]],
    [4, ["あの玉、今度こそ押さえるぞ"]],
    [5, ["そっちに転がったら、返してくれよ"]],
  ]),
  cushion: pack("wish:cushion", [
    [3, ["座布団、ここに敷いてくれ", "座布団一枚。俺のぶんだ"]],
    [4, ["あのふかふか、腹を上にして寝たい"]],
    [5, ["座布団の端、きみにも貸してやる"]],
  ]),
};

const CATALOG = Object.freeze([
  ...Object.values(GREETING).flat(),
  ...Object.values(CARE).flat(),
  ...Object.values(WISH).flat(),
  ...Object.values(DETAIL).flat(),
  ...Object.values(DECOR_WISH).flat(),
  ...LONELY, ...PLAY, ...SHY, ...SULK, ...LAP, ...JEALOUS_IN, ...JEALOUS_OUT,
]);

/** 検査用。画面の選択と同じ並び（slot・届く肉球・文）。 */
export const tetsukoVoiceCatalog = () => CATALOG;

function pick(session, lines) {
  if (!lines?.length) return "";
  const level = Number(session.bondLevel) || 0;
  const open = lines.filter(line => line.at <= level);
  if (!open.length) return "";
  let hash = (Number(session.day) || 1) * 131 + (Number(session.turns) || 0) * 17;
  for (let i = 0; i < lines[0].slot.length; i += 1) hash += lines[0].slot.charCodeAt(i) * (i + 3);
  const index = ((hash % open.length) + open.length) % open.length;
  return open[index].text;
}

function rareBait(session) {
  return RARE_BAIT.has(session.yard?.record?.meal);
}

/** 昨日仕掛けたレア寄りの餌が、今日の小皿にある。その日にてつこにはおやつを出していない。 */
function jealousOnArrival(session) {
  const record = session.yard?.record;
  if (!record || record.foodDay !== session.day || !rareBait(session)) return false;
  return session.treatDay !== session.day - 1;
}

/** 帰り際に、明日のレア寄りの餌だけ仕掛けた。今日のおやつは出していない。 */
function jealousOnLeave(session) {
  const record = session.yard?.record;
  if (!record || record.foodDay !== session.day + 1 || !rareBait(session)) return false;
  return session.treatDay !== session.day;
}

/** 保存済みのなかよしが肉球3つに届くと、ふれあいの反応に心の声が出る。 */
export function tetsukoThought(session, reaction) {
  if (session.bondLevel < TETSUKO_VOICE_LEVEL || !reaction || reaction.line) return "";
  if (reaction.warn || reaction.drop || reaction.ignored) return pick(session, SULK);
  if (reaction.shy) return pick(session, SHY);
  if (reaction.kind === "open") return pick(session, jealousOnArrival(session) ? JEALOUS_IN : GREETING[session.mood]);
  if (reaction.id === "ask") {
    const wish = reaction.wish || session.wish;
    if (wish?.kind === "decor" && DECOR_WISH[wish.prop]) return pick(session, DECOR_WISH[wish.prop]);
    return pick(session, WISH[wish?.kind]);
  }
  if (reaction.id === "lonely" && session.stage >= 3) return pick(session, LONELY);
  if (reaction.pose === "lap") return pick(session, LAP);
  if (reaction.kind === "leave" && jealousOnLeave(session)) return pick(session, JEALOUS_OUT);
  if (reaction.kind === "play") {
    if (reaction.pounce) return ""; // 着地の声まで一瞬なので、飛びつきは擬音だけ。
    return pick(session, reaction.art === "crouch" ? DETAIL.stalk : reaction.art === "reach" ? DETAIL.paw : PLAY);
  }
  if (reaction.sweet) return pick(session, DETAIL[reaction.zone]);
  if (reaction.moment === "first_rub") return pick(session, DETAIL.rub);
  if (reaction.kind === "brush" && reaction.pose === "paw") return pick(session, DETAIL.brushPaw);
  if (reaction.id && Object.hasOwn(DETAIL, reaction.id)) return pick(session, DETAIL[reaction.id]);
  return pick(session, CARE[reaction.kind]);
}

// 肉球が少なくても、触れ方やおねだりへの返事がしぐさでわかるようにする。
// 毎回の抽選は進めず、初めてのしぐさ・人物の台詞・嫌がる合図はそのまま残す。
export function visitCaption(session, reaction) {
  if (reaction.line || reaction.found || reaction.warn || reaction.drop || reaction.ignored ||
      reaction.pose === "lap") return reaction.text;
  if (session.stage === 0) {
    if (reaction.kind !== "pet") return reaction.text;
    if (reaction.sweet && session.petZoneStreak > 1) return "今度は、耳がふたつともこちらを向いた。";
    if (reaction.sweet) return reaction.text;
    return {
      head: "頭をなでる。片目だけ開けて、こちらを見た。",
      chin: "あごの下で、ひげが指をくすぐった。",
      back: "背中をひとなで。逃げる気はないらしい。",
    }[reaction.zone] || reaction.text;
  }
  if (reaction.kind === "pet" && reaction.sweet) {
    if (session.petZoneStreak > 1) return "指を離すと、同じところをすり寄せてきた。";
    const spot = { head: "頭", chin: "あごの下", back: "背中" }[reaction.zone];
    return `今日のお気に入りは${spot}らしい。喉が鳴りだした。`;
  }
  if (reaction.kind === "pet" && !reaction.moment) {
    if (reaction.granted) return "手を出すなり、ぐいっと頭を寄せてきた。";
    if (session.petZoneStreak > 1) return {
      head: "なでる手に合わせて、少しずつ目を細めた。",
      chin: "指を引くと、あごもついてきた。",
      back: "手のひらが通るたび、背中がゆるく盛り上がる。",
    }[reaction.zone] || reaction.text;
  }
  if (reaction.kind === "brush" && reaction.pose === "melt") {
    if (reaction.granted) return "ブラシが触れる前から、もう目を細めている。";
    if (session.brushes > 1) return "ひとくし通すたびに、背中が少しずつ低くなる。";
  }
  if (reaction.kind === "watch" && reaction.moment === "paws_together" && reaction.granted)
    return "隣に座ると、てつこも前足をそろえて座り直した。";
  return reaction.text;
}

// 手帳を読み返した時のひとこと。右は写真を残した後。昔の写真も同じように読める。
const BOOK_THOUGHTS = {
  first_paw: ["手が出た。つい。", "爪、ちゃんとしまってるだろ"],
  hug_toy: ["こいつは俺が預かる", "撮り終わっても返さないぞ"],
  brush_bliss: ["もう少し右だ。そこそこ", "……こんな顔してたのか"],
  waiting: ["足音でわかるよ", "戸が開く前から、ここにいた"],
  first_rub: ["きみに俺の匂いをつけとく", "これで迷子にならないな"],
  box_peek: ["まだ見つけるなよ", "耳でばれたか"],
  ball_watch: ["……戻ってこないな", "玉のほうも撮ってやれよ"],
  paws_together: ["隣、座るんだろ？", "きみの靴もそろってたぞ"],
  odd_sleep: ["寝やすいんだ、これが", "……ムカイには見せるなよ"],
  lap_nap: ["足がしびれたら教えろよ", "寝たふり、気づいてた？"],
  box_over_bed: ["箱も俺にくれたんだろ？", "ベッドは夜に使ってるぞ"],
  see_off: ["角を曲がるまで見てるから", "このあと、振り向いたよな"],
};

export function bookThought(level, id, photo) {
  if (level < TETSUKO_VOICE_LEVEL) return "";
  return BOOK_THOUGHTS[id]?.[photo ? 1 : 0] || "";
}

// 帰りの札に残す、はじめのひとこと。遊びの抽選を進めず、今回見たしぐさを優先する。
export function visitNote(session, moments) {
  const pick = (...lines) => lines[session.sessions % lines.length];
  if (session.drops) return pick("ちょっと、しつこかったな。", "次は、向こうから来るのを待とう。");
  if (moments.has("lap_nap")) return pick("膝、まだあったかい。", "足、しびれた。……まあ、いいか。", "ズボンに毛がびっしりだ。");
  if (moments.has("hug_toy")) return pick("じゃらし、やっと返してくれた。", "あの前足、けっこう力あるな。");
  if (session.photoTaken) return pick("帰ったら、もう一回見よう。", "これ、待ち受けにしようかな。", "撮れた。……誰かに見せたい。");
  if (session.sweetFound) return {
    head: "頭、もう一回なでたくなるな。",
    chin: "あごの下か。覚えとこう。",
    back: "背中、なでがいがあるなあ。",
  }[session.sweet];
  const care = session.careBy;
  if (care.wish) return pick("今の、通じたよな？", "ちょっと猫語、わかってきたかも。");
  if (care.brush) return pick("この毛で、もう一匹できそうだ。", "あの毛並み、明日まで持つかな。");
  if (care.treat) return pick("おやつの袋、しまっても見てる。", "顔洗ってるとこ、ずっと見てられるな。");
  if (care.play) return pick("俺のほうが先にバテそうだ。", "明日、右腕だけ筋肉痛かも。");
  if (care.pet) return pick("指に、ちょっと毛がついてる。", "手のひらに、まだ毛の感触が。");
  if (session.night) return pick("店の明かり、ここまで届くんだな。", "夜風、気持ちよかったな。");
  return pick("並んでぼんやりするのもいいな。", "あれ、もうこんな時間か。", "今度もここ、座っていいかな。");
}
