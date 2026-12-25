// 作業中も同じ卓にいる相手（#6113 の10）。工程の並びとランクの間に小さな顔札を置き、こちらの出来に表情と短い一言で応える。
// 操作は受けず、工程も止めない。相手の出来や進みの速さは数字にしない（勝敗は投票で決まるため、優劣の予告に見せない）。
// 台詞の土台は #6078（選曲待ち）の「作業中のライバルの一言」。
import { el } from "../core/util.js";
import { faceFrame, faceIconUrl, portraitInfo } from "../core/data.js";
import { accentOf } from "../looks/vertical/talk.js";
import { shortFlavor } from "./rules.js";

const LABELS = { water: "水入れ", mix: "配合", pack: "詰め", holes: "穴あけ", heat: "炭焼き", timer: "蒸らし", dodge: "蒸らし", pull: "吸い出し" };
const GRADES = ["D", "C", "B", "A", "S", "SS", "SSS"];
// 一言は約2.8秒。水入れ・配合の後・炭焼きの後・吸い出しの、一戦で最大4回だけ。針を刺す間と雑念をよける間は話さない。
const TALK_MS = 2800, FACE_MS = 1700, FACE_GAP = 3200;

// lag: こちらが次の工程へ進んでから、相手の札が追いつくまで。手の早さの違いだけを見せる。
// favorite: その店の常連や博士戦の四人が喜びそうな葉（wants）が、2g以上ずつ入っていた時の一言。
const FOES = {
  naru: {
    lag: 900,
    open: ["先に始めてるぜ。手は抜かねえからな", "よし、いつもの手順でいくか"],
    mix: name => `${name}か。……メモ取っていいか？`,
    wants: ["mint"], favorite: "ミントか。あいつ、もうこっち見てるぞ",
    just: "全部、俺と同時かよ。やるな",
    early: "その炭、俺ならもうちょい待つぜ",
    late: "灰が白いな。ひと振りしとけよ",
    last: ["いい匂いさせてんな。でも、勝つのは俺だ", "こっちも仕上げだ。最後まで抜くなよ"],
  },
  ageha: {
    lag: 0,
    open: ["もう決めちゃった！ うち、今日はこれ♪", "見ててよ！ 今日のうち、絶好調だから♪"],
    mix: name => `${name}だ！ 一口目、うちが予約っ♪`,
    wants: ["vanilla"], favorite: "それバニラでしょ？ アイスとっとけばー！",
    just: "ピカッ、パッて！ ハジメっち、うますぎ！",
    early: "えっ、もう取るの？ うちまだだよ！",
    late: "ハジメっち、それ炭ちっちゃくない？",
    last: ["その煙きれい！ でも、うちだって負けない！", "こっちもラスト！ 絶対負けないからね！"],
  },
  adam: {
    lag: 2600,
    open: ["俺の葉は、もう決まっている", "炭を起こす前から、勝負は始まっている"],
    mix: name => name === "ダブルアップル" ? "……分かっているな、はじめ" : `${name}か。俺はダブルアップルだ`,
    wants: ["white_gummy_bear"], favorite: "パイナップルか。半分は正解だ",
    just: "……見事だ。炭に文句はない",
    early: "まだ黒いな。炭にも食べ頃がある",
    late: "待ちすぎだ。炭は熟さんぞ",
    last: ["ここからだ。香りは、最後の一口で決まる", "急ぐな。ダブルアップルは逃げん"],
  },
  minto: {
    lag: 1500,
    open: ["みんとの手元、見ちゃだめだよ？♡", "今日も本気のミント、作っちゃうね♡"],
    mix: name => `${name}を指名？ 見る目あるね♡`,
    wants: ["double_apple"], favorite: "ダブルアップル？ ふたりも指名したの？♡",
    just: "炭ばっかり見てたね。次は、みんとね♡",
    early: "もう待てなかったの？ せっかちさん♡",
    late: "みんとなら、そんなに待たせないよ？♡",
    last: ["最後まで、みんとのこと意識しててね♡", "みんとの一台、もう仕上がるよ♡"],
  },
  dr_charcoal: {
    lag: 1900,
    open: ["さて、炭から選ぼうか。いい音だ", "計測開始。……ああ、こっちの話だよ"],
    mix: name => `${name}か。熱の入り方、測っていい？`,
    wants: ["vanilla", "white_gummy_bear", "double_apple", "mint"], favorite: "四人の味が揃ったね。みんな、前のめりだ",
    just: "今の手つき、うちの機械に教えてくれない？",
    early: "そこで取るのか。芯の温度を知りたいな",
    late: "少し縮んだね。その炭、量っていい？",
    last: ["いい温度だ。……いや、自分の台が先だ", "さあ、仕上げだ。負けるつもりはないよ"],
  },
};

/** 顔札と同じ枠で、立ち絵から表情だけを切り抜く。届くまではふだんの顔のまま。 */
function expression(id, face, ratio) {
  const info = portraitInfo(id, face);
  const frame = info && faceFrame(id, info.style);
  if (!frame) return null;
  const [x, y, side] = frame.box, tall = side * ratio;
  const image = new Image();
  image.fetchPriority = "low";
  image.src = info.src;
  const node = el("i", { hidden: true, dataset: { face }, style: {
    backgroundImage: `url("${info.src}")`,
    backgroundSize: `${896 / side * 100}% auto`,
    backgroundPosition: `${x / (896 - side) * 100}% ${(y + (side - tall) * .72) / (1200 - tall) * 100}%`,
  } });
  image.decode().then(() => { node.dataset.ready = "true"; }, () => {});
  return node;
}

export function createOpponent(rival, again = false) {
  const lines = FOES[rival.id];
  const faces = ["surprise", "smile"].map(face => expression(rival.id, face, 2 / 3)).filter(Boolean);
  const label = el("b");
  const card = el("div.vs-foe-card", [el("div.vs-foe-face", [el("img", { src: faceIconUrl(rival.id), alt: "" }), ...faces])]);
  const talk = el("p.vs-foe-say", { hidden: true, "aria-live": "polite" });
  const root = el("div.vs-foe", { style: { "--foe": accentOf(rival.id) } }, [
    el("div.vs-foe-seat", { role: "img", "aria-label": `対戦相手の${rival.name}` }, [card, label]), talk,
  ]);
  const pick = pair => pair[again ? 1 : 0];
  let step = "", grade = "", hits, pending = null, lastFace = -Infinity, seated = false;
  let faceTimer, talkTimer, labelTimer;

  function show(face, mark) {
    clearTimeout(faceTimer);
    for (const node of faces) node.hidden = node.dataset.face !== face || !node.dataset.ready;
    delete card.dataset.react;
    if (!face) return;
    void card.offsetWidth; // 続けて同じ反応をしても、動きを頭から
    card.dataset.react = mark;
    lastFace = performance.now();
    faceTimer = setTimeout(show, FACE_MS);
  }
  function hush() {
    clearTimeout(talkTimer);
    talk.hidden = true;
  }
  function follow() {
    clearTimeout(labelTimer);
    const text = LABELS[step];
    if (!text || label.textContent === text) return;
    const change = () => {
      label.textContent = text;
      if (seated) label.animate?.([{ transform: "translateY(45%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 200, easing: "ease-out" });
      seated = true;
    };
    if (seated) labelTimer = setTimeout(change, lines.lag);
    else change();
  }

  return {
    root,
    /** 工程を終えた時。中身を見て、次の画面で言うことを決めておく。 */
    react(done, { mix, heat }) {
      if (done === "mix") {
        const [main] = Object.keys(mix || {}).filter(id => mix[id] > 0).sort((a, b) => mix[b] - mix[a]);
        if (!main) return;
        const favorite = lines.wants.every(id => mix[id] >= 2);
        pending = { step: "pack", text: favorite ? lines.favorite : lines.mix(shortFlavor(main)), face: favorite ? "surprise" : "smile" };
      } else if (done === "heat" && heat?.picks?.length) {
        const just = heat.picks.every(p => p === "just");
        const early = heat.picks.some(p => ["raw", "early", "pre"].includes(p));
        pending = { step: "timer", text: just ? lines.just : early ? lines.early : lines.late, face: just ? "surprise" : "smile" };
      }
    },
    /** 作業台の描き替えごとに呼ばれる。quiet は説明・数え・結果の札が出ている間。 */
    sync(now) {
      if (now.step !== step) {
        step = now.step;
        hush();
        if (step === "water") pending = { step, text: pick(lines.open), face: "smile" };
        if (step === "pull") pending = { step, text: pick(lines.last), face: "smile" };
        if (pending?.step !== step) pending = null;
        follow();
      }
      // 好調（A以上への昇格）には目を見張り、雑念に当たった時は少し笑う。小さな増減には動じない。
      const rose = grade && GRADES.indexOf(now.grade) > GRADES.indexOf(grade) && GRADES.indexOf(now.grade) >= 3;
      const hit = hits !== undefined && now.hits > hits;
      grade = now.grade;
      hits = now.hits;
      if ((rose || hit) && talk.hidden && performance.now() - lastFace > FACE_GAP) show(rose ? "surprise" : "smile", rose ? "startle" : "nod");
      if (!pending || now.quiet) return;
      const { text, face } = pending;
      pending = null;
      talk.textContent = text;
      talk.hidden = false;
      show(face, face === "surprise" ? "startle" : "nod");
      talkTimer = setTimeout(hush, TALK_MS);
    },
    dispose() {
      for (const timer of [faceTimer, talkTimer, labelTimer]) clearTimeout(timer);
      root.remove();
    },
  };
}
