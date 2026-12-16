// 恋人のコンティニュー台本と、スミさん／恋人の出演者選び（#2524・2026-11-06 オーナー指示）。
// 恋人は「プレミア」の希少枠ではなく、スミさんと同じ通常枠として出る。出演者はスミさんか、そのセーブで成立済みの恋人だけ。
// 好感度や知り合いフラグから恋人だと推測しない（state.lovers だけを見る）。
// 台本は前バージョン（2026-11-07 オーナー決定で戻した）。恋人がプレイヤーに直接語りかける。敗因では差し替えない。
// 縦の灯火では各行の直後に follow を続ける。旧版プレビューは元の7行／4行。
export const LOVER_CONTINUE_SCRIPTS = {
  tsumugi: {
    id: "lover_tsumugi", title: "ずっと見てますから", name: "つむぎ",
    bio: "恋人 / つむぎ", speaker: "tsumugi", duration: 20,
    audio: null, // 音声生成後 ../assets/audio/voice/continue/lover_tsumugi.mp3 を指定
    reactions: {
      retry: { text: ["……次の手も、描かせてください"], faces: ["sad", "smile"], effect: "pencil", word: "続きが描けますね" },
      quit: { text: ["……今日はここまで。お疲れさまです"], faces: ["normal", "smile"], effect: "canvas", word: "今日は休みましょう" },
    },
    cues: [
      { at: 0, face: "sad", text: "……さっきの手、描いてたんです", follow: [
        { face: "normal", text: "ここ。指のところ" },
      ] },
      { at: 1.8, face: "normal", text: "迷って、それでも動かしたところ", follow: [
        { face: "sad", text: "何度も、何度も" },
      ] },
      { at: 4.2, face: "normal", text: "……今のページ、消しません", follow: [
        { face: "normal", text: "失敗？ 違います", emphasis: "違います" },
      ] },
      { at: 7, face: "smile", text: "……あの線、好きなんです", follow: [
        { face: "smile", text: "迷った跡まで、全部", emphasis: "全部" },
      ] },
      { at: 10.3, face: "smile", text: "次の線も、見せてもらえますか", follow: [
        { face: "sad", text: "……あ、待って" },
      ] },
      { at: 13.6, face: "normal", text: "……休むなら、隣にいます", follow: [
        { face: "normal", text: "でも、もう一枚", emphasis: "もう一枚" },
        { face: "smile", text: "描きたいんです" },
      ] },
      { at: 16.5, face: "smile", text: "……はじめさんは、どうしたいですか" },
    ],
  },
  minto: {
    id: "lover_minto", title: "私もあきらめない", name: "栞",
    bio: "恋人 / 仕事を離れた素の栞", speaker: "minto", duration: 20,
    audio: null,
    reactions: {
      retry: { text: ["……うん。次も、ちゃんと見てるよ"], faces: ["ura_sad", "ura_smile"], effect: "warm", word: "ぎゅってするから" },
      quit: { text: ["……頑張ったね。一緒に帰ろ？"], faces: ["ura_normal"], effect: "warm", word: "頑張ったの、知ってるよ" },
    },
    cues: [
      { at: 0, face: "ura_surprise", text: "……はじめくん、大丈夫？", follow: [
        { face: "ura_normal", text: "私ね、見てたよ" },
      ] },
      { at: 1.8, face: "ura_sad", text: "……上手くいかなかったところも", follow: [
        { face: "ura_sad", text: "そこから粘ったところも" },
      ] },
      { at: 4.2, face: "ura_sad", text: "……ちゃんと、見てたよ", follow: [
        { face: "ura_surprise", text: "ほら、私の手", emphasis: "私の手" },
      ] },
      { at: 7, face: "ura_normal", text: "……私も、ちょっと悔しい", follow: [
        { face: "ura_normal", text: "爪の跡、ついちゃった" },
      ] },
      { at: 10.3, face: "ura_normal", text: "……続けるなら、応援してる", follow: [
        { face: "ura_smile", text: "今度は、その手、貸して" },
      ] },
      { at: 13.6, face: "ura_smile", text: "帰りは一緒に帰ろ。……約束", follow: [
        { face: "ura_normal", text: "……その前に" },
        { face: "ura_smile", text: "ぎゅってしていい？", emphasis: "ぎゅって" },
      ] },
      { at: 16.5, face: "ura_smile", text: "……もう一回、作ってみる？" },
    ],
  },
  rio: {
    id: "lover_rio", title: "この先の香り", name: "凛想",
    bio: "恋人 / 凛想", speaker: "rio", duration: 20,
    audio: null,
    reactions: {
      retry: { text: ["いいね。次の一台、確かめよう"], faces: ["serious", "smile"], effect: "scan", word: "次の一台、私に見せて" },
      quit: { text: ["……うん。やめどきも判断のうち"], faces: ["normal"], effect: "scan", word: "やめどきも判断のうち" },
    },
    cues: [
      { at: 0, face: "serious", text: "……お疲れ、はじめくん", follow: [
        { face: "normal", text: "ちょっと、こっち見て" },
      ] },
      { at: 1.8, face: "normal", text: "一台じゃ、まだ分からないでしょ", follow: [
        { face: "smile", text: "私？ もちろん気になる" },
      ] },
      { at: 4.2, face: "normal", text: "うまくいかない日だって、あるよ", follow: [
        { face: "serious", text: "今の香り、覚えてる？", emphasis: "今の香り" },
      ] },
      { at: 7, face: "smile", text: "次は一つ、条件を変えてみる？", follow: [
        { face: "normal", text: "あとは、さっきのまま" },
      ] },
      { at: 10.3, face: "normal", text: "……急がなくていい", follow: [
        { face: "smile", text: "答え合わせ、したいな", emphasis: "答え合わせ" },
      ] },
      { at: 13.6, face: "smile", text: "……付き合うよ、最後まで", follow: [
        { face: "normal", text: "私も知りたい" },
        { face: "smile", text: "あの香りの先", emphasis: "香りの先" },
      ] },
      { at: 16.5, face: "normal", text: "……次、どうする？" },
    ],
  },
  ageha: {
    id: "lover_ageha", title: "帰るには早くない？", name: "あげは",
    bio: "恋人 / MELTY PUFF", speaker: "ageha", duration: 20,
    audio: null,
    reactions: {
      retry: { text: ["っしゃあ！ 次いこ、ハジメっち！"], faces: ["excited"], effect: "cheer", word: "っしゃあ！" },
      quit: { text: ["おっけ！ 今日は撤収！ お疲れ！"], faces: ["smile"], effect: "farewell", word: "うち見てたし！" },
    },
    cues: [
      { at: 0, face: "surprise", text: "今の、めっちゃ悔しいじゃん！", follow: [
        { face: "serious", text: "ちょい待ち、こっち見て！" },
      ] },
      { at: 1.8, face: "serious", text: "ハジメっち、うちも悔しい！", follow: [
        { face: "surprise", text: "てか、次どうする？" },
      ] },
      { at: 4.2, face: "excited", text: "なら次、一個だけ変えてこ！", follow: [
        { face: "smile", text: "あっ、うちはね！" },
      ] },
      { at: 7, face: "excited", text: "応援の声、まだ残ってるし！", follow: [
        { face: "serious", text: "今の、まだ半分だし！", emphasis: "まだ半分" },
      ] },
      { at: 10.3, face: "smile", text: "ハジメっちの次、うち見たい！", follow: [
        { face: "surprise", text: "って、帰る準備してる！？" },
      ] },
      { at: 13.6, face: "smile", text: "帰る時は、一緒に帰ろ！", follow: [
        { face: "serious", text: "でも、今は？" },
        { face: "excited", text: "せーのっ！", emphasis: "せーのっ！" },
      ] },
      { at: 16.5, face: "excited", text: "もっかい、行っちゃう？" },
    ],
  },
  samechan: {
    id: "lover_samechan", title: "サメの王からの緊急命令", name: "サメちゃん",
    bio: "恋人 / SHISHARK", speaker: "samechan", duration: 20, audio: null,
    reactions: {
      retry: { text: ["コロちゃんと一緒に、再出航じゃ！"], faces: ["surprise", "excited"], effect: "shark", word: "再出航じゃ！" },
      quit: { text: ["……うむ。今日は一緒に帰ろう"], faces: ["normal", "smile"], effect: "shark", word: "よくやった" },
    },
    cues: [
      { at: 0, face: "surprise", text: "……お主、大丈夫か？", follow: [
        { face: "ventriloquism", text: "『勇者はじめ、顔を上げよ！』", emphasis: "勇者はじめ" },
      ] },
      { at: 1.8, face: "serious", text: "……むう、今のは悔しいのう", follow: [
        { face: "surprise", text: "こら、コロちゃん、待て！" },
      ] },
      { at: 4.2, face: "ventriloquism", text: "『王命である！ もう一台見せよ！』", follow: [
        { face: "ventriloquism", text: "『今すぐ！ ここで！』", emphasis: "今すぐ！" },
      ] },
      { at: 7, face: "ventriloquism", text: "…コロちゃん！ 命令はなしじゃ！", follow: [
        { face: "ventriloquism", text: "『では、お願いじゃ！』", emphasis: "お願い" },
      ] },
      { at: 10.3, face: "normal", text: "……わしも、次を見たいだけじゃ", follow: [
        { face: "smile", text: "こっちじゃ、こっち！" },
      ] },
      { at: 13.6, face: "smile", text: "……隣の席は、空けておくからの", follow: [
        { face: "ventriloquism", text: "『余も待つぞ！』" },
        { face: "normal", text: "わしもじゃ！" },
      ] },
      { at: 16.5, face: "smile", text: "……お主は、どうしたい？" },
    ],
  },
  mashiro: {
    id: "lover_mashiro", title: "まだ味見してない", name: "ましろ",
    bio: "恋人 / ましろ", speaker: "mashiro", duration: 20,
    audio: null,
    reactions: {
      retry: { text: ["……うん、もう一台。待ってるね"], faces: ["sleep", "smile"], effect: "stars", word: "もう一台" },
      quit: { text: ["……じゃあ、帰ろっか。お疲れさま"], faces: ["sleep"], effect: "stars", word: "いっぱい頑張ったね" },
    },
    cues: [
      { at: 0, face: "sleep", text: "……ん。お疲れ、はじめくん", follow: [
        { face: "normal", text: "……寝てないよ" },
      ] },
      { at: 1.8, face: "normal", text: "……僕、はじめくんの煙、好きだよ", follow: [
        { face: "smile", text: "もうひと口、ってなる", emphasis: "もうひと口" },
      ] },
      { at: 4.2, face: "normal", text: "……僕も、作り直すことあるよ", follow: [
        { face: "sad", text: "悔しくて、眠れなくて" },
      ] },
      { at: 7, face: "sad", text: "……勝てない日も、隣にいるよ", follow: [
        { face: "normal", text: "今も。ほら、ここ" },
      ] },
      { at: 10.3, face: "smile", text: "……終わったら、お茶にしよ", follow: [
        { face: "sleep", text: "……あ、待って" },
      ] },
      { at: 13.6, face: "sleep", text: "……僕は、ここにいるよ", follow: [
        { face: "normal", text: "まだ、起きてる" },
        { face: "smile", text: "味見、したいから", emphasis: "味見" },
      ] },
      { at: 16.5, face: "smile", text: "……もう一台、作る？" },
    ],
  },
  hiyori: {
    id: "lover_hiyori", title: "君の一台を", name: "ひより",
    bio: "恋人 / ひより", speaker: "hiyori", duration: 20, audio: null,
    reactions: {
      retry: { text: ["……うん。応援してるね"], faces: ["normal", "smile"], effect: "warm", word: "応援してるね" },
      quit: { text: ["……今日は、ゆっくり休んでね"], faces: ["sad", "smile"], effect: "warm", word: "ゆっくり休んでね" },
    },
    cues: [
      { at: 0, face: "normal", text: "……はじめくん、お疲れさま", follow: [
        { face: "smile", text: "手、ぎゅっと握ってるよ" },
      ] },
      { at: 1.8, face: "sad", text: "うまくいかない日も、あるよね……", follow: [
        { face: "normal", text: "ほら、手、開いて？" },
      ] },
      { at: 4.2, face: "normal", text: "……すぐに決めなくても、いいよ", follow: [
        { face: "smile", text: "……私の本音、聞く？" },
      ] },
      { at: 7, face: "smile", text: "君の一台、吸ってみたいな……", follow: [
        { face: "normal", text: "……言っちゃった" },
      ] },
      { at: 10.3, face: "normal", text: "……続けるなら、応援してる", follow: [
        { face: "smile", text: "……ふふ、欲張りかな" },
      ] },
      { at: 13.6, face: "sad", text: "今日は、休んでもいいんだよ……", follow: [
        { face: "normal", text: "でも、私ね" },
        { face: "smile", text: "もう少し、見たいな", emphasis: "もう少し" },
      ] },
      { at: 16.5, face: "smile", text: "……はじめくんは、どうしたい？" },
    ],
  },
  noor: {
    id: "lover_noor", title: "風が変わったら", name: "ヌール",
    bio: "恋人 / カフェ・オアシス", speaker: "noor", duration: 20, audio: null,
    reactions: {
      retry: { text: ["カシコマリ！ 次の一台、楽しみにしてる"], faces: ["normal", "smile"], effect: "warm", word: "楽しみにしてる" },
      quit: { text: ["お疲れさま。落ち着いたら話そうね"], faces: ["normal", "smile"], effect: "warm", word: "落ち着いたら話そうね" },
    },
    cues: [
      { at: 0, face: "normal", text: "おっ、大丈夫か大丈夫か？ ……ハジメ？", follow: [
        { face: "sad", text: "ああ、その顔、知ってる" },
      ] },
      { at: 1.8, face: "sad", text: "悔しいね。……そりゃ、悔しいよ", follow: [
        { face: "normal", text: "私も負けると、その顔！", emphasis: "私も" },
      ] },
      { at: 4.2, face: "normal", text: "砂丘の道もね、風で毎日変わるの", follow: [
        { face: "serious", text: "昨日の道が消えちゃう！" },
      ] },
      { at: 7, face: "smile", text: "だから次は、違う線を選べばいい", follow: [
        { face: "smile", text: "面白いでしょ？" },
      ] },
      { at: 10.3, face: "serious", text: "次に作る一台も、私は楽しみだよ", follow: [
        { face: "normal", text: "あ、私ばっかり喋ってる！" },
      ] },
      { at: 13.6, face: "normal", text: "今日は休むって決めても、いいよ", follow: [
        { face: "smile", text: "もう一本……" },
        { face: "normal", text: "あ、一台か！", emphasis: "一台" },
      ] },
      { at: 16.5, face: "smile", text: "……ハジメは、どうしたい？" },
    ],
  },
};

/**
 * 出演者を選ぶ。候補はスミさんと、そのセーブで恋人関係が成立している人（state.lovers）だけ。
 * 第1章の栞は大会の対戦相手なので、恋人であっても登場させない。
 * スミさんと恋人は同じ確率で選び、直前と同じ人物は（他に候補がいれば）続けて出さない。
 * 選定は GAME OVER の発生時に1回だけ行い、セーブや画面切替で選び直さない。
 */
export function chooseContinueSpeaker(lovers = [], chapter = 1, rng = Math.random, previousSpeaker = null) {
  const eligible = [...new Set(Array.isArray(lovers) ? lovers : [])].filter(id => Boolean(LOVER_CONTINUE_SCRIPTS[id]))
    .filter(id => id !== "minto" || chapter > 1);
  const pool = ["sumi", ...eligible];
  const fresh = pool.filter(id => id !== previousSpeaker);
  const choices = fresh.length ? fresh : pool;
  const roll = Number(rng());
  const index = Number.isFinite(roll) ? Math.min(choices.length - 1, Math.max(0, Math.floor(roll * choices.length))) : 0;
  return choices[index];
}
