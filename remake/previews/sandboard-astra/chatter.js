// 砂丘での二人の呼び方は ch4_desert.json に合わせる。左がヌール、右がなる。
const calls = {
  start: ["ハジメ、手加減しないよ！", "はじめ、勝負だ！"],
  startFast: ["今日の砂、速いでしょ？", "おっ、板が走るな！"],
  bolt: ["あっ、それも拾うの？", "よく拾ったな！"],
  extended: ["えっ、まだ加速するの？", "そこでつなぐか！"],
  flow: ["そこ、私も狙ってた！", "その砂、よく滑るだろ？"],
  boost: ["わっ、ハジメが本気だ！", "ここまで取っといたのか！"],
  trick: ["くるっときれいに回ったね！", "おっ、いい回転だ！"],
  double: ["目、回ってない？", "今の、あとで教えろよ！"],
  land: ["着地、私より上手かも！", "膝、うまく使ったな！"],
  near: ["ひゃっ、すれすれ！", "今の、わざと寄せたのか？"],
  smash: ["岩まで吹っ飛んだ！", "岩ごとかよ！"],
  recover: ["もう立てたの？　速い！", "よし、戻ってきたな！"],
  fall: ["大丈夫？　焦らないで！", "慌てんな、まだいける！"],
  passed: ["あっ、抜いたなー！", "くっそ、そこで抜くか！"],
  pass: ["お先に、ハジメ！", "そこ、空いてたぜ！"],
  ahead: ["私を置いてく気？", "くっそ、いい滑りだな！"],
  behind: ["ほら、追いついてみて！", "追いついてこいよ！"],
  close: ["ふふ、いい勝負だね！", "並ぶと燃えるな！"],
  hill: ["この坂、私のお気に入り！", "もう一本滑りてえな！"],
  fun: ["ハジメ、楽しいでしょ？", "ははっ、楽しいなこれ！"],
  sand: ["口、閉じて！　砂入るよ！", "……口に砂、入った"],
  finishAhead: ["まだ追いつけるもん！", "まだだ、追い抜くぞ！"],
  finishBehind: ["先に着いちゃうよー！", "最後まで気は抜かねえよ"],
  finishClose: ["やだ、負けたくない！", "絶対に負けねえ！"],
};

// 先頭の走行距離で間を空け、抜きつ抜かれつや技の直後を優先する。
const windows = [0, .13, .32, .51, .7, .88];

export function createChatter() {
  const said = new Set();
  let voice, index, next, until, text, pending, lead;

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
    text = calls[key][voice];
    until = g.t + 1.9;
    next = g.t + 5;
    return text;
  }
  return { reset, event, line };
}
