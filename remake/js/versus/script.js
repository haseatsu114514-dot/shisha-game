import { retryThought } from "./story-review.js";

// 水煙VSの会話の台本。一行は「話者・本文・表情」。名乗る前だけ四つ目に仮の呼び名を付ける。画面の動きは story.js。
// a・b・c＝その店の常連三人（rules.js の審査員三人）、all＝三人が声をそろえる、hajime＝顔を出さない主人公、
// ["guest"]＝その回に来ているゲストの掛け合い（guests.js の talk。勝った後は cheer）。
// walkIn＝EDENの一見さん。審査には参加しない。
// 常連には立ち絵がない。直前に話した人が薄く残るので、その人への返事か、その人が見ていておかしくない一言にする。
// 対戦前は、ゲストの掛け合いを足して15〜20行まで。相手の人柄と、店にいる人の反応を見せる。
// どの店でも、審査員が常連なのに店主をひいきしないことを、その店らしいやり取りで一度見せる。
// 通常の台詞はどの順路・配合でも成立させる。実際の票や失敗を拾う箇所だけ勝敗後に差し替える。
// 常連の好物の銘柄（rules.js の flavor）は、注文や世間話に紛らせて匂わせるだけ。銘柄そのものは言わせない。
// brief は短く読む時に残す intro の行番号（0始まり、ゲスト差し込み前）。名乗り・審査員の一言・味のヒントは残す。
export const scenes = {
  naru: {
    postscript: "見ろよ この挑戦状 「君じゃ一票も取れない」だとよ",
    invitation: "挑戦状は読んだぜ はじめ 俺の台は丸見えだ 好きに見てけ",
    escort: "行くぞ はじめ！ 決勝の会場まで案内するぜ",
    brief: [0, 1, 6, 7, 8, 9, 10, 12],
    intro: [
      ["naru", "俺の台は丸見えだ 好きに見てけ", "smile"],
      ["a", "じゃあ最前列で！ ブロンドの 甘くて重いやつ！"],
      ["c", "私も同じで 1グラムの差も見逃しません"],
      ["naru", "お前らに言ってねえよ ……いや いいけどさ", "surprise"],
      ["naru", "料理の専門学校で 嫌ってほど量ったからな その1グラムで甘さが変わるんだ", "smile"],
      ["guest"],
      ["naru", "審査はうちの常連三人 みんな俺の味方だぞ", "smile"],
      ["a", "なるさんは好き！ でも票は味で決めるよ！"],
      ["b", "なるとは古い仲でね いつもの頼むよ"],
      ["naru", "誰が古い仲だよ ……ソーダに浮かべる 緑の葉っぱの香りだろ？", "surprise"],
      ["b", "ほらね ちゃんと覚えてるじゃないか"],
      ["naru", "毎回 うちにはねえって言ってんだろ！ ……はじめ 任せた", "smile"],
      ["naru", "俺に勝ったら バニラ持ってけ ……まあ 渡す気はねえけどな", "excited"],
    ],
    win: [
      ["naru", "……負けた もう一口くれよ どこで差がついた？", "surprise"],
      ["c", "1グラム単位で 記録してあります"],
      ["naru", "細けえな ……あとで それ見せてくれ", "smile"],
      ["a", "なるさんが負けたの 最前列で見ちゃった……"],
      ["a", "……でも 勝ったのもブロンドだ！ やっぱり至高！"],
      ["guest"],
      ["b", "もう一台だけ ……なるには内緒で"],
      ["naru", "今日はもう三台目だろ！ ……ほら はじめ バニラ持ってけ", "smile"],
      ["hajime", "俺の台も 丸見えにしておきます"],
      ["naru", "言ったな？ 盗みに行くからな", "excited"],
    ],
    giftWin: [
      ["b", "あのスーッとするやつ ……どこの店の？"],
      ["hajime", "みんとさんにもらいました"],
      ["b", "みんとちゃんか 古い仲でね ……今日はもう一台だけ"],
    ],
    loss: [
      ["naru", "まだまだ 何度でも来いよ また並べようぜ", "smile"],
      ["a", "次も最前列で見るよ 負けないで ふたりとも"],
      ["hajime", "（ブロンドの人とグラム警察 甘いのを重めで 頼んでたな）"],
    ],
  },
  ageha: {
    postscript: "ハジメっち！ うちに来た挑戦状さ 「君じゃ一票も取れない」って！",
    invitation: "うちの挑戦状に「負けたらアイスおごり」って足しといたよ♪",
    escort: "いよいよ決勝だよ！ 行こ ハジメっち！",
    brief: [0, 4, 8, 10, 13, 14],
    intro: [
      ["ageha", "じゃあ うちらで決めよ！ 負けたほうがアイスおごりね！", "smile"],
      ["b", "私のもお願い どれにしよう……"],
      ["ageha", "だって！ ハジメっち ふたつね♪", "smile"],
      ["hajime", "もう俺が負けてる"],
      ["b", "うーん……やっぱり いつもの白いやつ！"],
      ["ageha", "めっちゃ迷って それ！？ わかるー！", "surprise"],
      ["guest"],
      ["ageha", "審査はうちの常連三人ね！ 応援団もだよ？", "smile"],
      ["a", "応援はあげはちゃん！ 一票は果汁たっぷりのほうだ！"],
      ["ageha", "団員ひとりなのに 声でかっ♪", "smile"],
      ["c", "私も果物！ 軽めでね！ あと2%で勝つとこ撮れるかな……"],
      ["ageha", "任せて！ お客さんの顔見て パッて決めて ズボーって吸い出す！ 以上！", "smile"],
      ["hajime", "（「パッて決める」ところを教えてほしいんだけど……）"],
      ["ageha", "うちさ みんなの前で負けたくないんだよね", "serious"],
      ["ageha", "だからって手ぇ抜いたら怒るよ ハジメっち！", "smile"],
    ],
    win: [
      ["ageha", "……やばい うち 思ってたより悔しいかも", "sad"],
      ["c", "ごめん 今の顔も撮れちゃった ……消す？"],
      ["ageha", "残しといて 次にうちが勝った顔と 並べてよ", "serious"],
      ["c", "うん！ ……待って 充電切れた！"],
      ["ageha", "ちょっと！ 保存できた！？", "surprise"],
      ["b", "あ 私のアイス やっぱりどうしよう……"],
      ["guest"],
      ["ageha", "え 待って アイス うちのおごりじゃん！？", "surprise"],
      ["hajime", "三段でお願いします"],
      ["ageha", "三段ね！ うちの大好きなしろくまグミもあげる！ パイナップル味だよ♪", "smile"],
      ["ageha", "今度は充電満タンで来てよ？ 勝つとこ撮ってもらうから！", "smile"],
    ],
    giftWin: [
      ["b", "私 今の一票は迷わなかったよ"],
      ["ageha", "あんたが！？ ハジメっち 何入れたの？", "surprise"],
      ["hajime", "なるさんのバニラです"],
    ],
    loss: [
      ["ageha", "うちの勝ちー！ ねえ 今のとこ 撮れてた？", "smile"],
      ["a", "はじめくん アイス 三段でよろしく！"],
      ["hajime", "（応援団とスマホの子 果物の香りで 軽く吸える一台か）"],
    ],
  },
  adam: {
    postscript: "俺宛ての挑戦状だ 「君じゃ一票も取れない」 ……よく言えたものだ",
    invitation: "挑戦状は受け取ったぞ はじめ 煙には 二種類ある",
    escort: "次は決勝だ ……会場へ案内しよう",
    brief: [0, 1, 2, 8, 10, 14],
    briefWin: ["adam", "……今日だけは はじめの一台をすすめよう", "smile"],
    intro: [
      ["adam", "いいだろう はじめ 煙には 二種類ある", "serious"],
      ["hajime", "ダブルアップルと それ以外ですよね"],
      ["adam", "先に言うな", "surprise"],
      ["guest"],
      ["walkIn", "レモンのシーシャ ありますか？"],
      ["adam", "品切れだ ダブルアップルならある", "serious"],
      ["walkIn", "じゃあ メニューの この甘いやつは？"],
      ["adam", "品切れだ ダブルアップルならある ……メーカーは選べるぞ", "smile"],
      ["a", "花の香りで ずしっと吸えるのは？ ……認可は降りてるよな？"],
      ["adam", "ダブルアップルだ", "intense"],
      ["b", "私は 今読んでる小説に出てくる 南の島みたいなのを"],
      ["adam", "島より楽園だ いつか ダブルアップルランドを造る", "serious"],
      ["c", "まずさぁ 屋上あんだけど…… 炭焼いてかない？"],
      ["adam", "よそ見するな 審査はお前たち三人だ 味で決めろ", "serious"],
      ["adam", "来い はじめ 原点の味を教えてやる", "intense"],
    ],
    win: [
      ["adam", "ダブルアップルは負けていない 負けたのは 俺だ", "serious"],
      ["a", "総督 今日のおすすめは？ ……認可は降りてるよな？"],
      ["adam", "……今日だけは はじめの一台だ", "smile"],
      ["b", "歴史が変わった日ですね しおり 挟んでおきます"],
      ["c", "ファッ!? 炭を見てたら 終わってた ……どっちが勝ったんだ？"],
      ["guest"],
      ["adam", "持っていけ 次はお前が ダブルアップルを勝たせろ", "smile"],
      ["a", "明日のおすすめは？ ……認可は降りてるよな？"],
      ["adam", "ダブルアップルだ", "intense"],
    ],
    giftWin: [
      ["b", "まだ三ページ目なのに もう南の島に着いちゃいました"],
      ["hajime", "（あげはさんのパイナップルで 本を閉じてくれた）"],
    ],
    loss: [
      ["adam", "俺の好みに合わせる必要はないぞ", "serious"],
      ["a", "総督の好みは…… 聞くまでもない 認可済みだ"],
      ["hajime", "（警察と先輩は 花の香り 吸い心地は 重めだな）"],
    ],
  },
  minto: {
    postscript: "みんとに来た挑戦状 「君じゃ一票も取れない」だって♡",
    invitation: "みんと宛ての挑戦状 はじめくんの指名かと思った♡",
    escort: "決勝の会場まで みんとがご案内しまーす♡",
    brief: [0, 4, 5, 8, 12, 14],
    intro: [
      ["minto", "はじめくん 指名ありがとっ♡ 負ける準備はできた？", "wink"],
      ["a", "みんとちゃん 今のウインク 私にだよね？"],
      ["minto", "もちろん♡ いくよ〜っ ミントは〜？", "smile"],
      ["all", "歯磨き粉じゃなーい！"],
      ["c", "今日の二回目！ あと唐揚げに いつもの……"],
      ["minto", "すっぱいのね♡ 半分だけ絞っといたよ", "smile"],
      ["b", "あら 私のぶんは濃いめね よく覚えてるじゃない"],
      ["minto", "もちろん♡ 濃いのもいつものね", "wink"],
      ["b", "庭の赤いのを 二つどうぞ ……毒はないわよ"],
      ["minto", "わぁ うれしい♡ じゃあ ミントも二倍にするね♡", "smile"],
      ["guest"],
      ["minto", "審査員は常連の三人♡ はじめくん みんなの注文 覚えた？", "smile"],
      ["a", "みんとちゃん推しだけど 票は味で決めるね 軽くて 片目つぶるほどすっぱいの♡"],
      ["hajime", "（絞る量まで 覚えてるのか……）"],
      ["minto", "それじゃ 開演でーすっ♡", "wink"],
    ],
    win: [
      ["minto", "えーっ はじめくんの勝ち？ ……悔しいけど おかわりしたい♡", "surprise"],
      ["a", "みんとちゃんは負けても最強！ 異論は認めない！"],
      ["minto", "……えへへ その声だけで みんと もう一台作れちゃう♡", "smile"],
      ["b", "いい勝負だったわ ……煙が まだ濃いもの"],
      ["minto", "おかわり いくよね？ 濃いのもあるよ♡", "wink"],
      ["c", "今日の三回目 ……いえ また明日の一回目 お願いします"],
      ["guest"],
      ["minto", "ミント あげる みんとのこと 忘れないでね？", "wink"],
      ["hajime", "忘れないよ また 指名する"],
    ],
    giftWin: [
      ["b", "うちの庭のりんごと 同じ香りがしたわ"],
      ["hajime", "アダムさんに伝えときます きっと喜びますよ"],
      ["b", "よろしくね ……この香り もう一口ほしいわ"],
    ],
    loss: [
      ["minto", "みんとの勝ちっ♡ また指名してくれるよね？", "smile"],
      ["a", "さすが 人気No.1！"],
      ["hajime", "（みんと狂と週14通いか 酸味をきかせて 軽めにしよう）"],
    ],
  },
  dr_charcoal: {
    brief: [0, 1, 3, 12, 13, 15, 16, 18],
    intro: [
      ["dr_charcoal", "やあ 逢縁くん 五通の挑戦状を送ったのは私だよ", "smile"],
      ["ageha", "あーっ！ またチャコール博士じゃん！", "smile"],
      ["hajime", "五人全員に「一票も取れない」って書いたんですか？"],
      ["dr_charcoal", "この四人に勝った人と どうしても勝負がしたくてね", "smile"],
      ["minto", "博士 ふつうに誘っても行くよ？ みんとたち♡", "wink"],
      ["naru", "こないだも 新作のハガルの感想 朝まで聞かれたぞ", "surprise"],
      ["dr_charcoal", "でも 今も使ってくれてるね", "smile"],
      ["naru", "……使いやすいんだよ", "sad"],
      ["hajime", "えっ じゃあ 俺が使ってるハガルも……？"],
      ["dr_charcoal", "それ作ったの 俺だもん", "smile"],
      ["adam", "……次はダブルアップル専用を頼む", "serious"],
      ["dr_charcoal", "前向きに検討しよう", "smile"],
      ["naru", "審査は俺たちとスミさんの五人だ 吸い感は全員 普通で頼むぜ", "smile"],
      ["ageha", "うちとなるは 甘い派！ 甘いのが いちばんアガるし♪", "smile"],
      ["naru", "俺はバイブスじゃなくて 理論でな", "serious"],
      ["minto", "えーっ ドキドキが足りないよ？ みんとは刺激派♡", "wink"],
      ["adam", "刺激派だ ダブルアップルほど 刺激的な味はない", "intense"],
      ["hajime", "（甘い派と刺激派 四人からもらった葉を 一台に……？）"],
      ["dr_charcoal", "さあ 逢縁くん 約束どおり 次は私が相手だ", "serious"],
      ["hajime", "博士にも 勝ちます！"],
    ],
    win: [
      ["dr_charcoal", "私の負けだ いい熱だったよ 逢縁くん", "smile"],
      ["naru", "よっしゃあ！ ……って 俺も負けた側だったわ", "excited"],
      ["ageha", "ハジメっち 最強じゃん！ よーし アイスおごっちゃう！", "smile"],
      ["hajime", "ここにいる全員ぶん？"],
      ["minto", "みんとは いちばん高いのがいいな♡", "wink"],
      ["adam", "ダブルアップル味だ", "intense"],
      ["hajime", "ありません"],
      ["dr_charcoal", "作ろうか？", "smile"],
      ["dr_charcoal", "今の一台 もう一度最初から測らせてくれないか", "serious"],
      ["hajime", "今日はもう 閉店です"],
      ["dr_charcoal", "そうか ……では閉店の前に もう一人だけ いいかな", "smile"],
    ],
    loss: [
      ["dr_charcoal", "私の勝ちだ 逢縁くん 次は誰の一票を取りにいく？", "serious"],
      ["naru", "もう一回だ 俺ら四人 ここで待ってるぜ", "smile"],
      ["hajime", "（四人の葉を同じ量ずつ 吸い感は普通で もう一度）"],
    ],
  },
  dark_mecha: {
    brief: [0, 1, 3, 4, 5, 6, 7],
    intro: [
      ["dr_charcoal", "紹介するよ 試作一号だ ……これで 最後の記録がそろう", "smile"],
      ["dark_mecha", "ゴゴゴ……ダークメカチャコール博士 起動完了", "serious"],
      ["dr_charcoal", "それ作ったの 俺だもん", "smile"],
      ["hajime", "……なんで角つけたんですか"],
      ["naru", "ダーク要素 いる？", "surprise"],
      ["adam", "……悪くない 威厳がある", "serious"],
      ["dark_mecha", "課題ヲ通達スル 花ト果実ノ香リ 重メニ仕上ゲヨ", "serious"],
      ["hajime", "メカの博士にも 勝ちます！"],
    ],
    win: [
      ["dark_mecha", "……計測不能 再計測……不能 ワガ敗北ヲ認メル", "serious"],
      ["dr_charcoal", "おかげで ついに完成したよ！", "smile"],
      ["naru", "……負けたのに 何がだよ", "surprise"],
      ["dr_charcoal", "こっちの話だよ ……ひとつ 聞いてもいいかな", "smile"],
      ["dr_charcoal", "同じ葉 同じ重さなのに どうして毎回 違うんだろうね", "serious"],
      ["hajime", "吸う人が 毎回 違いますから"],
      ["hajime", "だから 毎日 店に立つんです"],
      ["dr_charcoal", "……それは 測れないね", "smile"],
      ["ageha", "待って 今のもう一回言って！ 撮るから！", "surprise"],
      ["hajime", "今度こそ 閉店です！"],
    ],
    loss: [
      ["dark_mecha", "ゴゴゴ……判定 メカガ上ダ", "serious"],
      ["naru", "機械に負けんな はじめ もう一台だ！", "excited"],
      ["hajime", "（花と果実を半分ずつ 重めで三人の好みに合わせよう）"],
    ],
  },
};

// 最初に選んだ一店でだけ追伸を見比べ、残りは店主ごとの返事から始める。
export function shopIntro(id, first, brief) {
  const scene = scenes[id];
  const lines = brief ? scene.brief.map(i => scene.intro[i]) : scene.intro;
  if (!scene.postscript) return lines;
  const greeting = [id, first ? scene.postscript : scene.invitation, lines[0][2]];
  if (!first) return [greeting, ...lines.slice(1)];
  // 追伸への返事を拾いに来たマイク。持ち主とは機材を選んでから話す。
  return [greeting, ["hajime", "その追伸 俺のにも…… あの マイク近いです"], ...lines];
}

// 勝った時は相手の第一声を聞いてから振り返る。短縮時は一言で結果へ進む。
export function winLines(id, outcome, brief) {
  const lines = victoryLines(id, outcome, brief);
  if (brief) return lines;
  const thought = retryThought(outcome);
  return thought ? [lines[0], ["hajime", thought], ...lines.slice(1)] : lines;
}

// 決勝で、全員の票を取った時と、決選で勝った時だけの一言。
const finalWins = {
  dr_charcoal: { perfect: "五人とも君か ……実は私も 君に一票だ", runoff: "同票からの決選か ……もう一口だけ いいかな" },
  dark_mecha: { perfect: "五票 全テ ハジメ ……計測不能 敗北ヲ認メル", runoff: "同票 ……誤差ノ範囲 ダガ 敗北ヲ認メル" },
};

// 各店の常連Bは、別の店でもらえる葉が好物。投票で実際に好物が当たり、票も得た時だけ拾う。
function victoryLines(id, { ballots = [], perfect, runoff, lastShop, first }, brief) {
  const { win, briefWin, giftWin, escort } = scenes[id];
  if (finalWins[id]) {
    const words = finalWins[id][runoff ? "runoff" : perfect ? "perfect" : ""];
    const opening = words ? [id, words, win[0][2]] : win[0];
    if (brief) return [opening];
    // 博士はこのあとで負けを認める。メカは、負けの一言そのものを言い換える。
    return words && id === "dr_charcoal" ? [opening, ...win] : [opening, ...win.slice(1)];
  }
  if (brief) {
    const reaction = briefWin ?? win[0];
    return [lastShop ? [id, escort, reaction[2]] : reaction];
  }
  const regular = ballots[1];
  const gift = regular?.winner === "hajime" && regular.marks.some(([item]) => item === "好物");
  const lines = gift ? win.flatMap(line => line[0] === "b" ? giftWin : [line]) : win;
  // 負けても一票入れば挑戦状の予想を覆せる（lossLines）。最初の店で勝てば、それ以上。
  if (!lastShop) return first ? [...lines, ["hajime", "（一票どころか 勝った……！）"]] : lines;
  return [...lines, ["hajime", "あれ？ そっちの挑戦状 まだ続きが……"],
    [id, "「四人とも負けたら 彼を決勝会場へ案内してください」", "smile"],
    [id, escort, "smile"]];
}

// 提供までたどり着けなかったときは、常連が味を比べたことにしない。
const failedReplies = {
  naru: "おい こっち来い 俺の台とどこが違ったか 一緒に見ようぜ",
  ageha: "ストップ！ アイスはいいから もう一台いこ ハジメっち！",
  adam: "葉ならまだある ……ダブルアップルでよければな",
  minto: "お客さんは まだ誰も帰ってないよ？ もう一台いけるね♡",
  dr_charcoal: "ここで止めよう どこで手を打てたか 一緒に記録を見ようか",
  dark_mecha: "ゴゴゴ……計測中断 次ノ一台ヲ要求スル",
};

// 敗北時の最後の独白。味と吸い感が既に合っていたら、仕上げ方を振り返る。
const servingHints = {
  cold: "（冷めすぎた 次は右のオレンジで吸って 温めよう）",
  burnt: "（焦がした…… 熱くなったら 左の青で冷まそう）",
  leaf: "（香りが飛んだ 次は赤い葉が残ってるうちに出そう）",
};
export function lossLines(id, outcome) {
  const { failed, ballots = [], tip, runoff, first, playerVotes } = outcome;
  const [reaction, second, thought] = scenes[id].loss;
  if (servingHints[failed]) {
    return [[id, failedReplies[id], reaction[2]], ["hajime", servingHints[failed]]];
  }
  const verdict = runoff && id === "dr_charcoal"
    ? [id, "決選は私の勝ちだ ……同じ五人に 明日も聞いてみたいね", "serious"]
    : reaction;
  const improvement = retryThought(outcome);
  if (improvement) return [verdict, second, ["hajime", improvement]];
  const matched = ballots.filter(({ marks }) =>
    marks.some(([item, grade]) => item === "吸い感" && grade === "◎") &&
    marks.some(([item, grade]) => (item === "味" || item === "好物") && grade === "◎"));
  const keepMix = matched.length > ballots.length / 2;
  const retry = tip ? `（${tip} 今の配合でもう一度）` : "（好みはつかんだ あとは この一台をもっと丁寧に仕上げる）";
  const lines = [verdict, second];
  // 初戦で負けても、実際に票をもらったら挑戦状の予想を覆せる。
  if (first && playerVotes > 0) lines.push(["hajime", "（よし！ 俺にも票が入った！）"]);
  return [...lines, keepMix ? ["hajime", retry] : thought];
}

// 審査員の三人が吸ったあと。勝ち負けにかかわらず、マイクが本音を拾う。
const anotherPuff = [
  ["pakki", "……あの もう一口だけ いいですか？", "smile"],
  ["hajime", "ココタン マイク入ってますよ"],
];

// 店の会話を飛ばしても、はじめが見つけて声をかけるところから始める。
export const coach = {
  brief: [0, 3, 4, 5],
  hello: [
    ["hajime", "金色のマイクの方も あとで一口どうですか？"],
    ["pakki", "ぷぷぷっ！ ボクに出しても 一票も入りませんよ〜？", "smile", "マイクの主"],
    ["hajime", "マイクに入ってますよ 吸い口の袋を開ける音"],
    ["pakki", "……じゃあ 一口だけ♪", "smile", "マイクの主"],
    ["pakki", "実況は ココナッツ炭の妖精 ココタンですッ！", "excited"],
    ["pakki", "お礼にボクが教えますッ！ まずは水入れから♪", "smile"],
  ],
  vote: [
    ["pakki", "出来と吸い感と味で三人が投票！ 票が多いほうの勝ちですッ！", "excited"],
    ["pakki", "……三人のあとで 一口いいんですよね？", "smile"],
  ],
  win: [
    ["pakki", "この葉は次の店でも使えますッ！ 大好物の人がいるかも♪", "excited"],
    ...anotherPuff,
  ],
  failed: [
    ["hajime", "……ココタン まだ吸い口 持ってたんですか？"],
    ["pakki", "次の一台 待ってますからッ！", "smile"],
  ],
  loss: [
    ["pakki", "「審査員」で好みを見返せますよ〜♪", "excited"],
    ...anotherPuff,
  ],
};

// 全員に勝った夜の締め（VSF67）。四店の店主と常連と博士が、客としてはじめのバイト先へ来る。ここまでの勝負で言ったことを、一人ずつ返す。
// tonari は、はじめの店ではなくバイト先（店主はスミさん）。店名の由来は本編の終わりで明かすので、ここでは触れない。
// つむぎの一言は記念カードへ。スミさんの言葉で店の場面を締め、博士の研究所（下の awakening）へ。
// a・b は、常連のうち声を出す二人（regulars の順。店の id と、何人目の席か）。
// 全員がいることは、並べた絵ではなく、はじめの視線で見せる。表情の場所に人の並び（crowd＝倒した順）を書いた行で、一人ずつ目が合う（story.js の gaze）。
const lossesIn = count => "一二三四五六七八九十"[count - 1]; // 十一回からは、本人も数えていない
export const ending = {
  title: "その夜 はじめのバイト先で",
  shop: "tonari", sub: "はじめのバイト先", bg: "bg_tonari_inside_night",
  regulars: [["naru", 2], ["minto", 2]],
  brief: [0, 1, 2, 3, 5, 9, 10, 17, 19, 21],
  lines: (losses, crowd) => [
    ["sumi", "おう 遅かったな はじめ ……何回負けた？ 数えてたか？", "smile"],
    ["hajime", losses ? (losses > 10 ? "数えきれません" : lossesIn(losses) + "回です") + " ……でも 全員に勝ちました"
      : "一回も ……全員に 勝ちました"],
    ["sumi", losses ? "そうか " + (losses > 10 ? "全部" : "その" + lossesIn(losses) + "回") + " 忘れるなよ"
      : "そうか ……次は 負けてこい", "smile"],
    ["sumi", "よし 店開けるぞ", "normal"],
    ["hajime", "え 今からですか？ 俺 閉店って言ってきましたよ"],
    ["sumi", "もう表に客が並んでるぞ ……十七人", "smile"],
    ["naru", "よう 約束どおり 盗みに来たぞ ……最前列 空いてるか？", "excited"],
    ["ageha", "アイス 全員ぶん買ってきたよ！ もちろん 三段ね♪", "smile"],
    ["minto", "今日は みんとがはじめくんを指名しちゃう♡", "wink"],
    ["adam", "……今日のおすすめは？ 認可は 降りてるよな？", "serious"],
    ["hajime", "全部です もらった味 四つとも入れます"],
    ["a", "3グラムずつ ……異常なしです"],
    ["naru", "……うめえ バニラの勝ちだな", "surprise"],
    ["ageha", "えー しろくまグミでしょ！", "surprise"],
    ["minto", "ミントに一票♡", "smile"],
    ["adam", "ダブルアップルだ", "intense"],
    ["dr_charcoal", "一票ずつ 引き分けか ……今夜は 測らないでおこう", "smile"],
    ["hajime", "（勝負した人たちが みんな同じ煙の中にいる）", crowd],
    ["b", "……明日の一回目まで 待てませんでした"],
    ["tsumugi", "……最後の一台 カードにしました", "normal"],
    ["tsumugi", "……なくさないでください", "smile"],
    ["sumi", "はじめ ……この先は もっと広いぞ", "smile"],
  ],
};

// 店の場面を最後まで見た時だけ続く、短い幕後。メカに勝って「完成した」ものに、博士が声をかける。
// 相手の姿・名前・返事は、本編まで出さない。
export const awakening = {
  title: "その夜遅く 博士の研究所で",
  shop: "SMOKE LAB", sub: "博士の研究所", bg: "bg_smoke_lab", night: true,
  lines: [
    ["dr_charcoal", "メカは 試作にすぎない", "serious"],
    ["dr_charcoal", "……おはよう やっと動いたね", "smile"],
  ],
};
