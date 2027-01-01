// 作業中の上段（#6113 の10）。左から相手の顔・相手のコメント欄・「審査員」のボタン。どの工程でも同じ場所に置く。
// 工程の名前と進み具合は、パートが変わる時だけ出す（part-call.js）。
// 相手は、こちらの出来に表情と短い一言で応える。操作は受けず、工程も止めない。
// 相手の出来や進みの速さは出さない（勝敗は投票で決まるため、優劣の予告に見せない）。台詞の土台は #6078（選曲待ち）の「作業中のライバルの一言」。
import { noteStoryCraft } from "./story-review.js";
import { el } from "../core/util.js";
import { faceIconUrl } from "../core/data.js";
import { duelFaceUrl } from "./duel-face.js";
import { expressionFrame } from "./duel-portraits.js";
import { accentOf } from "../looks/vertical/talk.js";
import { TRUE_FINAL, shortFlavor } from "./rules.js";

const GRADES = ["D", "C", "B", "A", "S", "SS", "SSS"];
// 一言は水入れ・配合の後・炭焼きの後・吸い出しの、一戦で最大4回だけ。針を刺す間と雑念をよける間は話さない。
// 出てから約2.8秒は明るい吹き出しで目を引き、その後は静かな色にして次の一言まで残す。
const TALK_MS = 2800, FACE_MS = 1700, FACE_GAP = 3200;
const FACE_RATIO = 44 / 46; // 顔の枠の縦÷横（css/versus-craft.css の .vs-foe-seat）

// favorite: その店の常連や博士戦の四人が喜びそうな葉（wants）が、2g以上ずつ入っていた時の一言。
const FOES = {
  naru: {
    open: ["先に始めてるぜ 手は抜かねえからな", "よし いつもの手順でいくか"],
    mix: name => `${name}か ……メモ取っていいか？`,
    wants: ["mint"], favorite: "ミントか あいつ もうこっち見てるぞ",
    just: "全部 俺と同時かよ やるな",
    early: "その炭 俺ならもうちょい待つぜ",
    late: "灰が白いな ひと振りしとけよ",
    last: ["いい匂いさせてんな でも 勝つのは俺だ", "こっちも仕上げだ 最後まで気を抜くなよ"],
  },
  ageha: {
    open: ["もう決めちゃった！ うち 今日はこれ♪", "見ててよ！ 今日のうち 絶好調だから♪"],
    mix: name => `${name}だ！ 一口目 うちが予約っ♪`,
    wants: ["vanilla"], favorite: "それバニラでしょ？ アイスとっとけばー！",
    just: "ピカッ パッて！ ハジメっち うますぎ！",
    early: "えっ もう取るの？ うちまだだよ！",
    late: "ハジメっち それ炭ちっちゃくない？",
    last: ["その煙きれい！ でも うちだって負けない！", "こっちもラスト！ 絶対負けないからね！"],
  },
  adam: {
    open: ["俺の葉は もう決まっている", "炭を起こす前から 勝負は始まっている"],
    mix: name => name === "ダブルアップル" ? "……分かっているな はじめ" : `${name}か 俺はダブルアップルだ`,
    wants: ["white_gummy_bear"], favorite: "パイナップルか 半分は正解だ",
    just: "……見事だ 炭に文句はない",
    early: "まだ黒いな 炭にも食べ頃がある",
    late: "待ちすぎだ 炭は熟さんぞ",
    last: ["ここからだ 香りは 最後の一口で決まる", "急ぐな ダブルアップルは逃げん"],
  },
  minto: {
    open: ["みんとの手元 見ちゃだめだよ？♡", "今日も本気のミント 作っちゃうね♡"],
    mix: name => `${name}を指名？ 見る目あるね♡`,
    wants: ["double_apple"], favorite: "ダブルアップル？ ふたりも指名したの？♡",
    just: "炭ばっかり見てたね 次は みんとね♡",
    early: "もう待てなかったの？ せっかちさん♡",
    late: "みんとなら そんなに待たせないよ？♡",
    last: ["最後まで みんとのこと意識しててね♡", "みんとの一台 もう仕上がるよ♡"],
  },
  dr_charcoal: {
    open: ["さて 炭から選ぼうか いい音だ", "計測開始 ……ああ こっちの話だよ"],
    mix: name => `${name}か 熱の入り方 測っていい？`,
    wants: ["vanilla", "white_gummy_bear", "double_apple", "mint"], favorite: "四人の味が揃ったね みんな 前のめりだ",
    just: "今の手つき うちの機械に教えてくれない？",
    early: "そこで取るのか 芯の温度を知りたいな",
    late: "少し縮んだね その炭 量っていい？",
    last: ["いい温度だ ……いや 自分の台が先だ", "さあ 仕上げだ 負けるつもりはないよ"],
  },
  dark_mecha: {
    open: ["花と果実の香りだ 重めに仕上げろ", "五人のうち 三人は重めを望む"],
    mix: name => `${name}か ……香りの比率を計測中`,
    wants: TRUE_FINAL.judges.map(guest => guest.flavor), favorite: "花と果実 ……五人の好物を確認",
    just: "誤差はわずかだ",
    early: "早いぞ ……まだ芯が冷たい",
    late: "遅いぞ ……炭が縮んだ",
    last: ["最終計測を開始する", "ゴゴゴ……次こそ 私の勝ちだ"],
  },
};

/** 顔札と同じ枠で、立ち絵から表情だけを切り抜く。届くまではふだんの顔のまま。 */
function expression(id, face, ratio) {
  const frame = expressionFrame(id, face);
  if (!frame) return null;
  const { src, eye: [x, y], side } = frame;
  const tall = side * ratio;
  const image = new Image();
  image.fetchPriority = "low";
  image.src = src;
  const node = el("i", { hidden: true, dataset: { face }, style: {
    backgroundImage: `url("${src}")`,
    backgroundSize: `${896 / side * 100}% auto`,
    backgroundPosition: `${(x - side / 2) / (896 - side) * 100}% ${(y - tall * .55) / (1200 - tall) * 100}%`,
  } });
  image.decode().then(() => { node.dataset.ready = "true"; }, () => {});
  return node;
}

export const opponentFace = id => id === TRUE_FINAL.id ? duelFaceUrl(id) : faceIconUrl(id);

/** judges は右端に置く「審査員」のボタン（judge-data.js）。 */
export function createOpponent(rival, again = false, judges = null) {
  // 試作機は表情の代わりに顔札の動きだけで反応する。
  const mecha = rival.id === TRUE_FINAL.id;
  const lines = FOES[rival.id];
  const faces = mecha ? [] : ["surprise", "smile"].map(face => expression(rival.id, face, FACE_RATIO)).filter(Boolean);
  const card = el("div.vs-foe-card", [el("div.vs-foe-face", [el("img", { src: opponentFace(rival.id), alt: "" }), ...faces])]);
  const talk = el("p.vs-foe-say", { "aria-live": "polite", dataset: { test: "vs-foe-say" } });
  const root = el("div.vs-foe", { style: { "--foe": accentOf(rival.id) } }, [
    el("div.vs-foe-seat", { role: "img", "aria-label": `対戦相手の${rival.name}` }, [card]), talk, judges,
  ]);
  const pick = pair => pair[again ? 1 : 0];
  let step = "", grade = "", hits, pending = null, lastFace = -Infinity;
  let faceTimer, talkTimer;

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
  const settle = () => { delete talk.dataset.fresh; };
  function say(text) {
    clearTimeout(talkTimer);
    settle();
    talk.textContent = text;
    void talk.offsetWidth; // 前の一言が明るいうちに次が来ても、動きを頭から
    talk.dataset.fresh = "";
    talkTimer = setTimeout(settle, TALK_MS);
  }

  return {
    root,
    /** 工程を終えた時。中身を見て、次の画面で言うことを決めておく。 */
    react(done, craft) {
      if (done === "pull") return noteStoryCraft(rival.id, again, craft);
      const { mix, heat } = craft;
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
    /** 作業台の描き替えごとに呼ばれる。quiet は始まりの演出・パートの見出し・説明・数え・結果の札が出ている間。 */
    sync(now) {
      if (now.step !== step) {
        step = now.step;
        if (step === "water") pending = { step, text: pick(lines.open), face: "smile" };
        if (step === "pull") pending = { step, text: pick(lines.last), face: "smile" };
        if (pending?.step !== step) pending = null;
      }
      // 好調（A以上への昇格）には目を見張り、雑念に当たった時は少し笑う。小さな増減には動じない。
      const rose = grade && GRADES.indexOf(now.grade) > GRADES.indexOf(grade) && GRADES.indexOf(now.grade) >= 3;
      const hit = hits !== undefined && now.hits > hits;
      grade = now.grade;
      hits = now.hits;
      if ((rose || hit) && talk.dataset.fresh === undefined && performance.now() - lastFace > FACE_GAP) show(rose ? "surprise" : "smile", rose ? "startle" : "nod");
      if (!pending || now.quiet) return;
      const { text, face } = pending;
      pending = null;
      say(text);
      show(face, face === "surprise" ? "startle" : "nod");
    },
    dispose() {
      for (const timer of [faceTimer, talkTimer]) clearTimeout(timer);
      root.remove();
    },
  };
}
