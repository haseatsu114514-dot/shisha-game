import { isCloseFinish } from "./race.js";

// 砂丘での二人の呼び方は ch4_desert.json に合わせる。左がヌール、右がなる。
const calls = {
  start: [["ハジメ、手加減しないよ！", "serious"], ["はじめ、勝負だ！", "excited"]],
  startFast: [["今日の砂、速いでしょ？", "smile"], ["おっ、板が走るな！", "smile"]],
  bolt: [["あっ、それも拾うの？", "surprise"], ["よく拾ったな！", "smile"]],
  extended: [["えっ、まだ加速するの？", "surprise"], ["そこでつなぐか！", "surprise"]],
  flow: [["そこ、私も狙ってた！", "serious"], ["その砂、よく滑るだろ？", "normal"]],
  boost: [["わっ、ハジメが本気だ！", "surprise"], ["ここまで取っといたのか！", "serious"]],
  trick: [["くるっときれいに回ったね！", "smile"], ["おっ、いい回転だ！", "smile"]],
  double: [["目、回ってない？", "normal"], ["今の、あとで教えろよ！", "smile"]],
  land: [["着地、私より上手かも！", "blush"], ["膝、うまく使ったな！", "normal"]],
  near: [["ひゃっ、すれすれ！", "surprise"], ["今の、わざと寄せたのか？", "surprise"]],
  smash: [["岩まで吹っ飛んだ！", "surprise"], ["岩ごとかよ！", "surprise"]],
  recover: [["もう立てたの？　速い！", "smile"], ["よし、戻ってきたな！", "excited"]],
  fall: [["大丈夫？　焦らないで！", "sad"], ["慌てんな、まだいける！", "serious"]],
  passed: [["あっ、抜いたなー！", "surprise"], ["くっそ、そこで抜くか！", "serious"]],
  pass: [["お先に、ハジメ！", "smile"], ["そこ、空いてたぜ！", "smile"]],
  ahead: [["私を置いてく気？", "sad"], ["くっそ、いい滑りだな！", "smile"]],
  behind: [["ほら、追いついてみて！", "normal"], ["追いついてこいよ！", "excited"]],
  close: [["ふふ、いい勝負だね！", "blush"], ["並ぶと燃えるな！", "excited"]],
  hill: [["この坂、私のお気に入り！", "smile"], ["もう一本滑りてえな！", "smile"]],
  fun: [["ハジメ、楽しいでしょ？", "smile"], ["ははっ、楽しいなこれ！", "excited"]],
  sand: [["口、閉じて！　砂入るよ！", "serious"], ["……口に砂、入った", "sad"]],
  finishAhead: [["まだ追いつけるもん！", "serious"], ["まだだ、追い抜くぞ！", "serious"]],
  finishBehind: [["先に着いちゃうよー！", "smile"], ["最後まで気は抜かねえよ", "normal"]],
  finishClose: [["やだ、負けたくない！", "serious"], ["絶対に負けねえ！", "serious"]],
};

// 先頭の走行距離で間を空け、抜きつ抜かれつや技の直後を優先する。
const windows = [0, .13, .32, .51, .7, .88];

export function createChatter() {
  const said = new Set();
  let voice, index, next, until, text, expression, pending, lead;

  function reset(g) {
    voice = g.rival?.who === "naru" ? 1 : 0;
    said.clear();
    index = lead = until = 0;
    next = 1.3;
    text = "";
    pending = null;
  }

  function offer(key, t, priority = 1) {
    if (t < next - .8 || said.has(key)) return;
    if (!pending || t - pending.t > .8 || priority >= pending.priority) pending = { key, t, priority };
  }

  function event(e, g) {
    if (!g.rival) return;
    switch (e.kind) {
      case "fall": offer("fall", g.t, 3); break;
      case "recover": offer("recover", g.t, 4); break;
      case "trick": offer(e.half >= 4 ? "double" : "trick", g.t, 3); break;
      case "near": if (e.closeness >= .72) offer("near", g.t); break;
      case "land": if (e.grade === "perfect") offer("land", g.t); break;
      case "bolt": offer(e.extended > 0 ? "extended" : "bolt", g.t, 2); break;
      case "smash": case "boost": case "flow": offer(e.kind, g.t); break;
    }
  }

  function line(g, rival) {
    if (!rival || !g.t || g.finished) return "";
    if (g.t < until) return text;
    if (index === windows.length || rival.finished) return "";

    const gap = g.z - rival.z;
    if (Math.abs(gap) > 2) {
      const side = Math.sign(gap);
      if (lead && lead !== side) offer(side > 0 ? "passed" : "pass", g.t, 2);
      lead = side;
    }

    const progress = Math.max(g.z, rival.z) / g.course.length;
    if (g.t < next || progress < windows[index]) return "";
    let key;
    if (!index) key = Math.random() < .5 ? "start" : "startFast";
    else if (index === windows.length - 1) {
      key = gap > 6 ? "finishAhead" : gap < -6 ? "finishBehind" : "finishClose";
    } else if (pending && g.t - pending.t < .9) {
      // 転んだ直後は立て直しの成否が分かるまで待つ。
      if (pending.key === "fall" && g.t - pending.t < .5) return "";
      key = pending.key;
    } else {
      if (progress < windows[index] + .09) return "";
      const position = gap > 6 ? "ahead" : gap < -6 ? "behind" : "close";
      key = [position, "hill", "sand", "fun"].find(k => !said.has(k));
    }
    pending = null;
    said.add(key);
    index++;
    [text, expression] = calls[key][voice];
    until = g.t + 1.9;
    next = g.t + 5;
    return text;
  }
  return { reset, event, line, get expression() { return expression; } };
}

// ゴール後は勝敗だけでなく、直前の一本からの変化や得意技にも反応する。
export function finishLine(r, delta, previous, firstLead = 0) {
  const reply = reaction(r, delta, firstLead);
  if (reply[1] !== previous?.[1]) return reply;
  const naru = r.race.who === "naru";
  if (!r.race.won) return ["smile", naru ? "今度はどこで仕掛けてくる？" : "次はどこで私を抜くつもり？"];
  if (r.maxCombo >= 10) return ["surprise", naru ? `${r.maxCombo}コンボ？　よくつないだな！` : `${r.maxCombo}コンボ！　どこまで続くの？`];
  return ["serious", naru ? "もう一本！　このまま帰れるかよ。" : "ハジメの通ったとこ、次は私が行く！"];
}

function reaction(r, delta, firstLead) {
  const naru = r.race.who === "naru";
  const { won } = r.race;
  if (won && firstLead < 0) return ["surprise", naru ? "最後の最後で差すかよ！" : "もう勝ったと思ってたのに！"];
  if (!won && firstLead > 0) return ["smile", naru ? "よっしゃ、最後に抜き返したぜ！" : "追いついた！　もう、息が……！"];
  if (isCloseFinish(r.race)) return won
    ? ["surprise", naru ? "うっそ、板の先っぽかよ！" : "えっ、私が先だと思ったのに！"]
    : ["smile", naru ? "ふぅ……今のは危なかったぜ。" : "ふふっ、最後は息、止めてたよ。"];
  if (delta < 0) return won
    ? ["surprise", naru ? "また速くなってる！　もう一本だ！" : "また速くなったの？　ずるい！"]
    : ["serious", naru ? "タイム縮めたな。次も逃げ切るぜ！" : "さっきより速いね。次は危ないかも。"];
  if (!won) {
    if (r.falls > r.recoveries) return ["serious", naru ? "転んだらすぐブーストだ！" : "転んだ瞬間にブースト、押してみて！"];
    if (!r.boosts) return ["normal", naru ? "金色の砂でブースト、試したか？" : "金色の砂でブーストしてみて！"];
    if (!r.perfect) return ["normal", naru ? "着地は輪が重なるまで待てよ。" : "輪が重なったら、そこで着地だよ。"];
    return ["smile", naru ? "ははっ、次も先に着くぜ！" : "もう一本行く？　私、まだ滑れるよ！"];
  }
  if (r.bestTrick >= 720) return ["surprise", naru ? "二回転まで決めて勝つのかよ！" : "二回転に見とれちゃった！"];
  if (!r.falls) return ["smile", naru ? "一度も転ばねえんだもんなあ。" : "一回も転ばなかったね、ハジメ！"];
  return ["serious", naru ? "もう一本だ。次は負けねえ！" : "悔しい！　もう一回、同じ坂で！"];
}
